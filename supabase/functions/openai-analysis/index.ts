import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface AnalysisRequest {
  personId: string;
  messages: string[];
  screenshots: string[];
  documents?: Array<{
    name: string;
    content?: string;
    mimeType?: string;
    size?: number;
    uri?: string;
  }>;
  userContext: {
    name: string;
    age: number;
    relationshipStatus: string;
    relationshipDuration?: string;
    additionalDetails?: string;
  };
  previousAnalysis?: any;
}

Deno.serve(async (req: Request) => {
  // Handle preflight OPTIONS request - return 200 OK
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: getUserError } = await supabase.auth.getUser(token);

    if (getUserError || !user) {
      return new Response(JSON.stringify({ error: 'Failed to authenticate user' }), {
        status: 401,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({ error: 'OpenAI API key not configured' }), {
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    // Read the request body once and store it
    const requestBodyText = await req.text();
    const requestBody = JSON.parse(requestBodyText);
    
    // Extract all needed data from the parsed body
    const { personId, messages, screenshots, userContext, documents = [], previousAnalysis }: AnalysisRequest & { documents?: any[] } = requestBody;

    console.log('Received analysis request:', {
      personId,
      messagesCount: messages?.length || 0,
      screenshotsCount: screenshots?.length || 0,
      documentsCount: documents.length,
      userContext: userContext?.name,
      hasPreviousAnalysis: !!previousAnalysis
    });

    // Log document details for debugging
    if (documents.length > 0) {
      console.log('Documents received:');
      documents.forEach((doc: any, index: number) => {
        console.log(`Document ${index + 1}: ${doc.name}, Content: ${doc.content ? `${doc.content.length} chars` : 'none'}, Type: ${doc.mimeType || 'unknown'}`);
      });
    }
    
    if (!personId || !userContext) {
      return new Response(JSON.stringify({ error: 'Missing required parameters' }), {
        status: 400,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    // Create analysis request in database
    const { data: analysisRequest, error: analysisError } = await supabase
      .from('analysis_requests')
      .insert({
        user_id: user.id,
        person_id: personId,
        partner_name: userContext.name,
        relationship_context: `${userContext.relationshipStatus} relationship`,
        query_details: {
          userAge: userContext.age,
          relationshipDuration: userContext.relationshipDuration,
          additionalDetails: userContext.additionalDetails,
        },
        status: 'processing',
      })
      .select()
      .single();

    if (analysisError) {
      console.error('Failed to create analysis request:', analysisError);
      return new Response(JSON.stringify({ error: 'Failed to create analysis request' }), {
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    // Create person analysis record linked to analysis request
    const { data: personAnalysis, error: personAnalysisError } = await supabase
      .from('person_analyses')
      .insert({
        user_id: user.id,
        person_id: personId,
        analysis_request_id: analysisRequest.id,
        status: 'processing',
      })
      .select()
      .single();

    if (personAnalysisError) {
      console.error('Failed to create person analysis:', personAnalysisError);
      return new Response(JSON.stringify({ error: 'Failed to create person analysis' }), {
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }

    // Save messages to database
    for (const message of messages) {
      if (message.trim()) {
        console.log('Saving message to database:', message.substring(0, 100) + '...');
        await supabase.from('messages_screenshots').insert({
          analysis_request_id: analysisRequest.id,
          user_id: user.id,
          type: 'message',
          content: message,
        });
      }
    }

    // Save screenshots to database (URLs only)
    for (const screenshot of screenshots) {
      if (screenshot && screenshot.trim()) {
        console.log('Saving screenshot to database:', screenshot);
        await supabase.from('messages_screenshots').insert({
          analysis_request_id: analysisRequest.id,
          user_id: user.id,
          type: 'screenshot',
          file_url: screenshot,
        });
      }
    }

    // Store documents in database if not already stored
    console.log('Processing documents for storage:', documents.length);
    for (const doc of documents) {
      if (doc.name) {
        console.log('Storing document in database:', doc.name, 'Content length:', doc.content?.length || 0);
        try {
          // Check if document already exists
          const { data: existingDoc } = await supabase
            .from('documents')
            .select('id')
            .eq('id', doc.id)
            .maybeSingle();

          if (!existingDoc) {
            // Document doesn't exist, create it
            await supabase.from('documents').insert({
              user_id: user.id,
              analysis_request_id: analysisRequest.id,
              person_id: personId,
              file_name: doc.name,
              file_size: doc.size || null,
              mime_type: doc.mimeType || null,
              content: doc.content || null,
              file_url: doc.uri || null,
              metadata: {
                hasContent: !!doc.content,
                platform: doc.platform || 'unknown',
                uploadedAt: new Date().toISOString(),
              },
            });
            console.log('Document stored successfully:', doc.name);
          } else {
            console.log('Document already exists in database:', doc.name);
          }
        } catch (docError) {
          console.error('Error storing document:', docError);
        }
      }
    }

    // Create analysis prompt
    const prompt = createAnalysisPrompt(messages, screenshots, documents || [], userContext, previousAnalysis);
    
    console.log('Generated prompt length:', prompt.length);
    console.log('Prompt preview:', prompt.substring(0, 1000) + '...');
    
    // Log document content being included in prompt
    if (documents && documents.length > 0) {
      console.log('Documents being included in prompt:');
      documents.forEach((doc: any, index: number) => {
        if (doc.content) {
          console.log(`Document ${index + 1} (${doc.name}): ${doc.content.substring(0, 200)}...`);
        } else {
          console.log(`Document ${index + 1} (${doc.name}): No content available`);
        }
      });
    }

    try {
      // Make OpenAI API call
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini-2024-07-18',
          messages: [
            {
              role: 'system',
              content: 'You are a professional relationship counselor and psychologist. Analyze the provided relationship data and provide insights in the EXACT JSON format requested. Do not add any additional text outside the JSON.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status} - ${await response.text()}`);
      }

      const data = await response.json();
      const analysisText = data.choices[0].message.content;
      
      // Extract JSON from markdown code blocks if present
      let cleanedAnalysisText = analysisText;
      const jsonMatch = analysisText.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        cleanedAnalysisText = jsonMatch[1];
      }
      
      // Parse the JSON response from OpenAI
      const analysis = JSON.parse(cleanedAnalysisText);
      
      const result = {
        id: crypto.randomUUID(),
        requestId: analysisRequest.id,
        probability: analysis.probabilityOfRomanticRelationship?.probabilityEstimate || analysis.probability || 0,
        detailedAnalysis: analysis.detailedAnalysis || '',
        suggestiveSteps: analysis.suggestiveSteps || [],
        improvementActions: analysis.improvementActions || [],
        overallScore: analysis.overallScore || 0,
        strengths: analysis.strengths || [],
        concerns: analysis.concerns || [],
        createdAt: new Date().toISOString(),
        individualPersonalityAnalysis: analysis.individualPersonalityAnalysis,
        interestAnalysis: analysis.interestAnalysis,
        probabilityOfRomanticRelationship: analysis.probabilityOfRomanticRelationship,
        finalTips: analysis.finalTips,
      };

      // Save successful API response to database
      await supabase.from('api_responses').insert({
        analysis_request_id: analysisRequest.id,
        user_id: user.id,
        person_id: personId,
        provider: 'openai',
        model: 'gpt-4o-mini',
        prompt_tokens: data.usage?.prompt_tokens || null,
        completion_tokens: data.usage?.completion_tokens || null,
        total_tokens: data.usage?.total_tokens || null,
        response_data: data,
        analysis_result: analysis,
        status: 'success',
      });

      // Update person analysis with results
      await supabase
        .from('person_analyses')
        .update({
          analysis_result: result,
          status: 'completed',
        })
        .eq('analysis_request_id', analysisRequest.id);

      // Update analysis request status
      await supabase
        .from('analysis_requests')
        .update({ status: 'completed' })
        .eq('id', analysisRequest.id);

      return new Response(JSON.stringify({ success: true, result }), {
        status: 200,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });

    } catch (openaiError) {
      console.error('OpenAI API error:', openaiError);
      
      // Process automatic refund on OpenAI failure
      try {
        console.log('Processing automatic refund due to OpenAI API failure...');
        
        // Get user's latest payment
        const { data: orders } = await supabase
          .from('stripe_user_orders')
          .select('*')
          .eq('order_status', 'completed')
          .order('order_date', { ascending: false })
          .limit(1);

        if (orders && orders.length > 0) {
          const latestOrder = orders[0];
          
          // Process refund through Stripe
          const refundResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/stripe-refund`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            },
            body: JSON.stringify({
              customerId: latestOrder.customer_id,
              paymentIntentId: latestOrder.payment_intent_id,
              amount: latestOrder.amount_total,
              reason: 'OpenAI API failure - automatic refund',
            }),
          });

          if (refundResponse.ok) {
            console.log('Automatic refund processed successfully');
          } else {
            console.error('Failed to process automatic refund');
          }
        }
      } catch (refundError) {
        console.error('Error during automatic refund process:', refundError);
      }
      
      // Save error to database
      await supabase.from('api_responses').insert({
        analysis_request_id: analysisRequest.id,
        user_id: user.id,
        person_id: personId,
        provider: 'openai',
        model: 'gpt-4o-mini',
        response_data: {},
        analysis_result: {},
        status: 'error',
        error_message: openaiError instanceof Error ? openaiError.message : 'Unknown error',
      });

      // Update person analysis status to failed
      await supabase
        .from('person_analyses')
        .update({ status: 'failed' })
        .eq('analysis_request_id', analysisRequest.id);

      // Update analysis request status
      await supabase
        .from('analysis_requests')
        .update({ status: 'failed' })
        .eq('id', analysisRequest.id);

      // Return error response with refund information
      const errorResult = {
        id: crypto.randomUUID(),
        requestId: analysisRequest.id,
        probability: 0,
        detailedAnalysis: 'Analysis failed due to technical issues. Your payment has been automatically refunded. Please try again later.',
        suggestiveSteps: ['Your payment has been refunded', 'Please try the analysis again'],
        improvementActions: ['Contact support if refund is not received within 5-10 business days'],
        overallScore: 0,
        strengths: ['Payment automatically refunded'],
        concerns: ['Technical issue prevented analysis'],
        createdAt: new Date().toISOString(),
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

      return new Response(JSON.stringify({ success: false, result: errorResult, refunded: true }), {
        status: 200,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        },
      });
    }
  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500,
      headers: { 
        ...corsHeaders, 
        'Content-Type': 'application/json' 
      },
    });
  }
});

function createAnalysisPrompt(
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
): string {
  // OpenAI token limits: 128,000 tokens total
  const MAX_TOKENS = 128000;
  const CHARS_PER_TOKEN = 3; // More conservative estimate: ~3 characters per token
  const RESERVED_TOKENS = 8000; // Reserve more tokens for prompt structure, system message, and response
  const AVAILABLE_TOKENS = MAX_TOKENS - RESERVED_TOKENS; // 120,000 tokens available
  const AVAILABLE_CHARS = AVAILABLE_TOKENS * CHARS_PER_TOKEN; // ~360,000 characters

  // Function to summarize long content
  function summarizeContent(content: string, maxLength: number): string {
    if (content.length <= maxLength) {
      return content;
    }
    
    // Take smaller portions to be more conservative
    const portionSize = Math.floor(maxLength * 0.25);
    const beginning = content.substring(0, portionSize);
    const ending = content.substring(content.length - portionSize);
    
    const summary = `\n\n[CONTENT SUMMARIZED - Original: ${content.length} chars, truncated to fit token limits. Beginning and end preserved.]\n\n`;
    
    return beginning + summary + ending;
  }

  // Combine all text content
  const allMessages = [...messages];
  
  console.log('createAnalysisPrompt called with:', {
    messagesCount: messages.length,
    documentsCount: documents.length,
    documentsWithContent: documents.filter(d => d.content && d.content.trim()).length
  });
  
  let totalContentLength = allMessages.join('\n').length;
  
  // Add document content to messages
  documents.forEach(doc => {
    if (doc.content && doc.content.trim()) {
      console.log(`Adding document content: ${doc.name} (${doc.content.length} chars)`);
      
      // Calculate remaining space for this document with safety buffer
      const safetyBuffer = 10000; // Extra buffer to be safe
      const remainingSpace = Math.max(0, AVAILABLE_CHARS - totalContentLength - safetyBuffer);
      const documentHeaderLength = `Document "${doc.name}" (${doc.mimeType || 'unknown type'}):\n`.length;
      const availableForContent = Math.max(0, remainingSpace - documentHeaderLength);
      
      let processedContent = doc.content;
      if (availableForContent > 1000) { // Minimum viable content size
        processedContent = summarizeContent(doc.content, availableForContent);
        console.log(`Document ${doc.name}: Original ${doc.content.length} chars, processed to ${processedContent.length} chars`);
      } else {
        processedContent = '[Document content truncated due to length limits]';
        console.log(`Document ${doc.name}: Truncated due to length limits`);
      }
      
      const documentEntry = `Document "${doc.name}" (${doc.mimeType || 'unknown type'}):\n${processedContent}`;
      allMessages.push(documentEntry);
      totalContentLength += documentEntry.length;
      
      // Stop adding documents if we're approaching the limit
      if (totalContentLength > AVAILABLE_CHARS * 0.9) {
        console.log('Approaching token limit, stopping document processing');
        return;
      }
    } else if (doc.name) {
      console.log(`Document ${doc.name} has no content to add - File reference only`);
      allMessages.push(`Document "${doc.name}" (${doc.mimeType || 'unknown type'}) - File uploaded but content not readable`);
    }
  });

  console.log('Total messages for prompt:', allMessages.length);
  console.log('Total content length:', totalContentLength);
  console.log('Estimated tokens:', Math.ceil(totalContentLength / CHARS_PER_TOKEN));
  console.log('Token limit check:', {
    maxTokens: MAX_TOKENS,
    reservedTokens: RESERVED_TOKENS,
    availableTokens: AVAILABLE_TOKENS,
    estimatedUsage: Math.ceil(totalContentLength / CHARS_PER_TOKEN),
    withinLimit: Math.ceil(totalContentLength / CHARS_PER_TOKEN) <= AVAILABLE_TOKENS
  });

  // Final safety check - if still too long, truncate the entire content
  const finalContent = allMessages.join('\n\n');
  const estimatedTokens = Math.ceil(finalContent.length / CHARS_PER_TOKEN);
  
  if (estimatedTokens > AVAILABLE_TOKENS) {
    console.log(`Content still too long (${estimatedTokens} tokens), applying final truncation`);
    const maxContentLength = AVAILABLE_TOKENS * CHARS_PER_TOKEN;
    const truncatedContent = finalContent.substring(0, maxContentLength - 1000) + '\n\n[Content truncated to fit within token limits]';
    allMessages.length = 0; // Clear array
    allMessages.push(truncatedContent);
    console.log('Applied final truncation, new length:', truncatedContent.length);
  }

  return `
You are a highly skilled relationship psychologist and emotional intelligence expert. Analyze the following relationship scenario and provide detailed analysis in the EXACT JSON format specified below.

## User Profile:
- Age: ${userContext.age}
- Relationship Status: ${userContext.relationshipStatus}
- Duration: ${userContext.relationshipDuration || 'Not specified'}
- Additional context: ${userContext.additionalDetails || 'None provided'}

## Communication Data:
${allMessages.length > 0 ? allMessages.map((msg, index) => `### Content ${index + 1}:\n${msg}`).join('\n\n') : 'No content provided'}

## Screenshots Data:
${screenshots.length > 0 ? `${screenshots.length} screenshot(s) provided for analysis` : 'No screenshots provided'}

## Documents Data:
${documents.length > 0 ? `${documents.length} document(s) provided: ${documents.map(d => `${d.name} (${d.mimeType || 'unknown type'}${d.content ? ` - ${d.content.length} characters of content included above` : ' - file reference only'})`).join(', ')}` : 'No documents provided'}

## Previous Analysis Results:
${previousAnalysis ? `
Previous analysis conducted for this person:
- Overall Score: ${previousAnalysis.overallScore || 'N/A'}/100
- Success Probability: ${previousAnalysis.probability || previousAnalysis.probabilityOfRomanticRelationship?.probabilityEstimate || 'N/A'}%
- Previous Detailed Analysis: ${previousAnalysis.detailedAnalysis || 'N/A'}
- Previous Strengths: ${previousAnalysis.strengths ? previousAnalysis.strengths.join(', ') : 'N/A'}
- Previous Concerns: ${previousAnalysis.concerns ? previousAnalysis.concerns.join(', ') : 'N/A'}
- Previous Communication Style: ${previousAnalysis.individualPersonalityAnalysis?.communicationStyle || 'N/A'}
- Previous Interest Level: ${previousAnalysis.interestAnalysis?.overallInterestLevel || 'N/A'}
- Previous Attachment Style: ${previousAnalysis.individualPersonalityAnalysis?.attachmentStyle || 'N/A'}
- Previous Emotional Intelligence: ${previousAnalysis.individualPersonalityAnalysis?.emotionalIntelligence || 'N/A'}/100
- Previous Romance Probability: ${previousAnalysis.probabilityOfRomanticRelationship?.probabilityEstimate || 'N/A'}%
- Previous Timeline Assessment: ${previousAnalysis.probabilityOfRomanticRelationship?.timelineAssessment || 'N/A'}

IMPORTANT: Use this previous analysis as context to:
1. Compare and contrast with new data provided
2. Identify changes, developments, or trends in the relationship
3. Note improvements, deteriorations, or stability
4. Provide continuity and progression in your analysis
5. Reference previous recommendations and assess their outcomes
6. Highlight what has changed since the last analysis
7. Build upon previous insights rather than starting from scratch
` : 'No previous analysis available for this person - this is a first-time analysis.'}

## Analysis Instructions:
- Analyze ALL provided messages and conversation data thoroughly
- Consider both text content, document content, and screenshot references
- If screenshots are mentioned, factor them into your analysis even though you cannot see them directly
- Provide comprehensive insights based on all available data
- Pay special attention to document content as it may contain detailed conversation logs
- Note: Some document content may have been summarized to fit within processing limits
${previousAnalysis ? '- CRITICAL: Compare new data with previous analysis and highlight changes, developments, and trends' : ''}
${previousAnalysis ? '- Provide insights on relationship progression since the last analysis' : ''}
${previousAnalysis ? '- Reference previous recommendations and assess their effectiveness' : ''}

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