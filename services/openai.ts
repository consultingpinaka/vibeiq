import { AnalysisResult } from '@/types/user';
import { supabase } from '@/lib/supabase';

export class OpenAIService {
  static async analyzeRelationship(
    personId: string,
    messages: string[],
    screenshots: string[],
    documents: Array<{name: string; content?: string; mimeType?: string}> = [],
    userContext: {
      name: string;
      age: number;
      relationshipStatus: string;
      relationshipDuration?: string;
      additionalDetails?: string;
    },
    previousAnalysis?: any
  ): Promise<any> {
    try {
      console.log('OpenAI Service - analyzeRelationship called');
      console.log('Parameters:', {
        personId,
        messagesCount: messages?.length || 0,
        screenshotsCount: screenshots?.length || 0,
        documentsCount: documents?.length || 0,
        userContext: userContext?.name
      });
      
      console.log('OpenAI Service - analyzeRelationship called with:', {
        personId,
        messagesCount: messages.length,
        screenshotsCount: screenshots.length,
        documentsCount: documents.length,
        userContext: userContext.name
      });
      
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        console.error('No authentication token found');
        throw new Error('No authentication token found');
      }

      console.log('Making request to OpenAI edge function...');
      // Call the Supabase Edge Function instead of OpenAI directly
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      if (!supabaseUrl) {
        throw new Error('Supabase URL not configured');
      }
      
      const response = await fetch(`${supabaseUrl}/functions/v1/openai-analysis`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          personId,
          messages,
          screenshots,
          documents,
          userContext,
          previousAnalysis,
        }),
      });

      console.log('OpenAI edge function response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('OpenAI edge function error:', errorData);
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      const data = await response.json();
      console.log('OpenAI edge function response:', data.success ? 'Success' : 'Failed');
      console.log('Full response data:', data);
      
      if (!data.success) {
        // If the API call failed and refund was processed, return the error result
        if (data.refunded) {
          console.log('Analysis failed but refund was processed');
          return data.result;
        }
        throw new Error(data.error || 'Analysis failed');
      }
      
      console.log('OpenAI analysis completed successfully');
      return {
        ...data.result,
        createdAt: new Date(data.result.createdAt),
      };
    } catch (error) {
      console.error('OpenAI analysis error:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      throw error;
    }
  }

  static createFailureResult(analysisRequestId?: string) {
    return {
      id: Date.now().toString(),
      requestId: analysisRequestId || Date.now().toString(),
      probability: 0,
      detailedAnalysis: 'Analysis failed due to technical issues. Your payment has been automatically refunded. Please try again later.',
      suggestiveSteps: ['Your payment has been refunded', 'Please try the analysis again'],
      improvementActions: ['Contact support if refund is not received within 5-10 business days'],
      overallScore: 0,
      strengths: ['Payment automatically refunded'],
      concerns: ['Technical issue prevented analysis'],
      createdAt: new Date(),
      individualPersonalityAnalysis: {
        personalityTraits: ['Analysis failed'],
        communicationStyle: 'Analysis failed - refund processed',
        emotionalIntelligence: 0,
        attachmentStyle: 'Unknown',
        keyCharacteristics: ['Refund processed']
      },
      interestAnalysis: {
        signsOfInterest: ['Analysis failed'],
        signsOfLimitations: ['Technical issues'],
        neutralityIndicators: [],
        overallInterestLevel: 'unknown'
      },
      probabilityOfRomanticRelationship: {
        keyFactorsFavoringRomance: ['Analysis failed'],
        factorsCautioning: ['Technical issues'],
        probabilityEstimate: 0,
        timelineAssessment: 'unknown'
      },
      finalTips: {
        strengths: ['Automatic refund processed'],
        areasOfConcern: ['Technical failure'],
        immediateActions: ['Refund has been processed automatically', 'Try analysis again later'],
        communicationAdvice: ['Contact support if needed'],
        thingsToAvoid: ['No action needed - refund processed'],
        longTermStrategy: 'Technical issues resolved, please try again'
      }
    };
  }

  static createAnalysisPrompt(
    messages: string[],
    screenshots: string[],
    documents: Array<{name: string; content?: string}> = [],
    userContext: {
      name: string;
      age: number;
      relationshipStatus: string;
      relationshipDuration?: string;
      additionalDetails?: string;
    },
    previousAnalysis?: any
  ): string {
    // Combine all text content
    const allMessages = [...messages];
    
    // Add document content to messages
    documents.forEach(doc => {
      if (doc.content) {
        allMessages.push(`Document "${doc.name}":\n${doc.content}`);
      }
    });

    return `
You are a highly skilled relationship psychologist and emotional intelligence expert. Analyze the following relationship scenario and provide detailed analysis in the EXACT JSON format specified below.

## User Profile:
- Age: ${userContext.age}
- Relationship Status: ${userContext.relationshipStatus}
- Duration: ${userContext.relationshipDuration || 'Not specified'}
- Additional context: ${userContext.additionalDetails || 'None provided'}

## Communication Data:
${allMessages.length > 0 ? allMessages.map((msg, index) => `### Content ${index + 1}:\n${msg}`).join('\n\n') : 'No messages provided'}

## Screenshots Data:
${screenshots.length > 0 ? `${screenshots.length} screenshot(s) provided for analysis` : 'No screenshots provided'}

## Documents Data:
${documents.length > 0 ? `${documents.length} document(s) provided: ${documents.map(d => d.name).join(', ')}` : 'No documents provided'}

## Previous Analysis Results:
${previousAnalysis ? `
Previous analysis conducted for this person:
- Overall Score: ${previousAnalysis.overallScore || 'N/A'}/100
- Success Probability: ${previousAnalysis.probability || 'N/A'}%
- Previous Detailed Analysis: ${previousAnalysis.detailedAnalysis || 'N/A'}
- Previous Strengths: ${previousAnalysis.strengths ? previousAnalysis.strengths.join(', ') : 'N/A'}
- Previous Concerns: ${previousAnalysis.concerns ? previousAnalysis.concerns.join(', ') : 'N/A'}
- Previous Communication Style: ${previousAnalysis.individualPersonalityAnalysis?.communicationStyle || 'N/A'}
- Previous Interest Level: ${previousAnalysis.interestAnalysis?.overallInterestLevel || 'N/A'}

IMPORTANT: Use this previous analysis as context to:
1. Compare and contrast with new data
2. Identify changes or developments in the relationship
3. Note improvements or deteriorations
4. Provide continuity in your analysis
5. Reference previous recommendations and their outcomes
` : 'No previous analysis available for this person - this is a first-time analysis.'}

---

IMPORTANT: Respond ONLY with valid JSON in this EXACT format:

{
  "overallScore": <number between 0-100>,
  "individualPersonalityAnalysis": {
    "personalityTraits": ["trait1", "trait2", "trait3"],
    "communicationStyle": "Detailed description of communication patterns",
    "emotionalIntelligence": <number 0-100>,
    "attachmentStyle": "secure/anxious/avoidant/disorganized",
    "keyCharacteristics": ["characteristic1", "characteristic2", "characteristic3"]
  },
  "interestAnalysis": {
    "signsOfInterest": ["sign1", "sign2", "sign3"],
    "signsOfLimitations": ["limitation1", "limitation2"],
    "neutralityIndicators": ["indicator1", "indicator2"],
    "overallInterestLevel": "high/medium/low"
  },
  "probabilityOfRomanticRelationship": {
    "keyFactorsFavoringRomance": ["factor1", "factor2", "factor3"],
    "factorsCautioning": ["caution1", "caution2"],
    "probabilityEstimate": <number 0-100>,
    "timelineAssessment": "immediate/short-term/long-term/unlikely"
  },
  "finalTips": {
    "strengths": ["strength1", "strength2", "strength3"],
    "areasOfConcern": ["concern1", "concern2"],
    "immediateActions": ["action1", "action2", "action3"],
    "communicationAdvice": ["advice1", "advice2", "advice3"],
    "thingsToAvoid": ["avoid1", "avoid2"],
    "longTermStrategy": "Comprehensive long-term relationship strategy description"
  },
  "detailedAnalysis": "Comprehensive analysis of the relationship dynamics",
  "suggestiveSteps": ["step1", "step2", "step3"],
  "improvementActions": ["action1", "action2", "action3"],
  "probability": <number 0-100>,
  "strengths": ["strength1", "strength2"],
  "concerns": ["concern1", "concern2"]
}

Provide realistic, evidence-based analysis with specific, actionable advice. Focus on psychological insights and practical relationship guidance.
    `;
  }
}