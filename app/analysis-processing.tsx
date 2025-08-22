import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Brain, CircleCheck as CheckCircle } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OpenAIService } from '@/services/openai';
import { products } from '@/src/stripe-config';

export default function AnalysisProcessingScreen() {
  const insets = useSafeAreaInsets();
  const { personId, fromPayment } = useLocalSearchParams<{ personId: string; fromPayment: string }>();
  const [isMounted, setIsMounted] = useState(false);
  const [status, setStatus] = useState<'processing' | 'completed' | 'error'>('processing');
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [personName, setPersonName] = useState<string>('');
  const router = useRouter();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    console.log('Analysis processing screen loaded with params:', { personId, fromPayment });
    
    if (!personId) {
      console.error('No personId provided to analysis processing');
      Alert.alert('Error', 'No person ID found');
      router.push('/(tabs)');
      return;
    }
    
    // Start analysis processing immediately
    console.log('Starting analysis processing...');
    processAnalysis();
  }, [isMounted, personId, fromPayment]);

  const processAnalysis = async () => {
    console.log('processAnalysis called with personId:', personId);
    
    // Ensure all variables are properly declared
    let previousAnalysis = null;
    let analysisData = null;
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('No authenticated user found');
        Alert.alert('Error', 'No authenticated user found');
        router.push('/');
        return;
      }
      
      // Get stored analysis data
      const storedData = await AsyncStorage.getItem('pendingAnalysis');
      const shouldFetchPrevious = await AsyncStorage.getItem('fetchPreviousAnalysis');
      console.log('Stored analysis data:', storedData);
      console.log('Should fetch previous:', shouldFetchPrevious);
      
      if (storedData) {
        // Clear stored data
        try {
          await AsyncStorage.removeItem('pendingAnalysis');
          console.log('Cleared stored analysis data');
        } catch (clearError) {
          console.error('Failed to clear stored data:', clearError);
        }
        
        analysisData = JSON.parse(storedData);
        console.log('Using stored analysis data:', analysisData);
        
        // Load documents from database if we have document IDs
        if (analysisData.documents && analysisData.documents.length > 0) {
          console.log('Loading documents from database...');
          const documentIds = analysisData.documents.map(d => d.id).filter(Boolean);
          
          if (documentIds.length > 0) {
            try {
              const { data: dbDocuments, error: docError } = await supabase
              .from('documents')
              .select('*')
              .in('id', documentIds)
              .eq('user_id', user.id);

              if (docError) {
                console.error('Error loading documents from database:', docError);
              } else if (dbDocuments) {
                console.log('Loaded documents from database:', dbDocuments.length);
                analysisData.documents = dbDocuments.map(doc => ({
                  id: doc.id,
                  name: doc.file_name,
                  size: doc.file_size,
                  mimeType: doc.mime_type,
                  content: doc.content,
                  uri: doc.file_url,
                  hasContent: !!doc.content
                }));
              }
            } catch (dbError) {
              console.error('Database error loading documents:', dbError);
            }
          }
        }
      } else if (fromPayment === 'true' && personId) {
        // Coming from payment, create minimal analysis data
        console.log('Coming from payment, creating analysis data for person:', personId);
        
        // Load any documents for this person from database
        try {
          const { data: dbDocuments, error: docError } = await supabase
          .from('documents')
          .select('*')
          .eq('person_id', personId)
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

          if (docError) {
            console.error('Error loading documents for person:', docError);
          }
          
          const documents = dbDocuments || [];
          console.log('Loaded documents for person from database:', documents.length);
        
          analysisData = {
            personId,
            screenshots: [],
            documents: documents.map(doc => ({
              id: doc.id,
              name: doc.file_name,
              size: doc.file_size,
              mimeType: doc.mime_type,
              content: doc.content,
              uri: doc.file_url,
              hasContent: !!doc.content
            })),
            additionalDetails: null,
          };
        } catch (dbError) {
          console.error('Database error loading person documents:', dbError);
          analysisData = {
            personId,
            screenshots: [],
            documents: [],
            additionalDetails: null,
          };
        }
      } else {
        console.log('No stored analysis data found, creating empty analysis data');
        analysisData = {
          personId,
          screenshots: [],
          documents: [],
          additionalDetails: null,
        };
      }


      const targetPersonId = analysisData.personId || personId;
      console.log('Target person ID:', targetPersonId);

      if (!targetPersonId) {
        console.error('No person ID found');
        Alert.alert('Error', 'No person ID found');
        router.push('/(tabs)');
        return;
      }

      // Get person details
      let person;
      try {
        const { data: personData, error: personError } = await supabase
        .from('persons')
        .select('*')
        .eq('id', targetPersonId)
        .eq('user_id', user.id)
        .maybeSingle();

        if (personError) {
          throw new Error(`Person fetch error: ${personError.message}`);
        }
        
        if (!personData) {
          throw new Error('Person not found');
        }
        
        person = personData;
      } catch (personFetchError) {
        console.error('Error fetching person:', personFetchError);
        Alert.alert('Error', 'Person not found. Please try starting a new analysis.');
        router.push('/(tabs)');
        return;
      }

      console.log('Found person:', person.name);
      setPersonName(person.name);

      // Get user details for context
      let userProfile;
      try {
        const { data: profileData, error: profileError } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

        if (profileError) {
          console.error('Error fetching user profile:', profileError);
          // Continue with default values if profile fetch fails
          userProfile = null;
        } else {
          userProfile = profileData;
        }
      } catch (profileFetchError) {
        console.error('User profile fetch error:', profileFetchError);
        userProfile = null;
      }

      // Prepare data for OpenAI analysis
      const messages = [];
      if (analysisData.additionalDetails && analysisData.additionalDetails.trim()) {
        messages.push(analysisData.additionalDetails);
      }
      
      // If no messages and coming from payment, add a default message
      if (messages.length === 0 && fromPayment === 'true') {
        messages.push(`Please analyze my relationship with ${person.name}.`);
      }

      console.log('Prepared messages for analysis:', messages.length);
      console.log('Screenshots for analysis:', analysisData.screenshots?.length || 0);
      console.log('Documents for analysis:', analysisData.documents?.length || 0);
      
      // Log document details
      if (analysisData.documents && analysisData.documents.length > 0) {
        analysisData.documents.forEach((doc: any, index: number) => {
          console.log(`Document ${index + 1}: ${doc.name}, Content: ${doc.hasContent ? `${doc.content?.length || 0} chars` : 'none'}, Platform: ${doc.platform || 'unknown'}`);
        });
      }
      
      const userContext = {
        name: userProfile?.name || 'User',
        age: userProfile?.age || 25,
        relationshipStatus: userProfile?.relationship_status || 'single',
        relationshipDuration: userProfile?.relationship_duration,
        additionalDetails: `Analyzing relationship with ${person.name} (${person.age} years old, ${person.relationship_type} relationship). ${person.more_about_person || ''}`,
      };

      console.log('Starting OpenAI analysis...');
      console.log('OpenAI request data:', {
        personId: targetPersonId,
        messagesCount: messages.length,
        screenshotsCount: analysisData.screenshots?.length || 0,
        documentsCount: analysisData.documents?.length || 0,
        userContext: userContext.name
      });
      
      // Fetch previous analysis result for this person
      
      if (shouldFetchPrevious === 'true') {
        console.log('Fetching previous analysis for person:', targetPersonId);
        
        try {
          const { data: previousApiResponse, error: prevError } = await supabase
          .from('api_responses')
          .select('analysis_result')
          .eq('user_id', user.id)
          .eq('person_id', targetPersonId)
          .eq('status', 'success')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

          if (prevError) {
            console.error('Error fetching previous analysis:', prevError);
          } else if (previousApiResponse?.analysis_result) {
            previousAnalysis = previousApiResponse.analysis_result;
            console.log('Found previous analysis result');
          } else {
            console.log('No previous analysis found');
          }
        } catch (prevAnalysisError) {
          console.error('Previous analysis fetch error:', prevAnalysisError);
        }
        
        // Clear the flag
        try {
          await AsyncStorage.removeItem('fetchPreviousAnalysis');
          console.log('Cleared previous analysis fetch flag');
        } catch (clearFlagError) {
          console.error('Failed to clear previous analysis flag:', clearFlagError);
        }
      }
      
      // Call OpenAI for analysis
      console.log('Calling OpenAI service with data:', {
        personId: targetPersonId,
        messages,
        screenshots: analysisData.screenshots || [],
        documents: analysisData.documents || [],
        userContext,
        hasPreviousAnalysis: !!previousAnalysis
      });
      
      let result;
      try {
        result = await OpenAIService.analyzeRelationship(
        targetPersonId,
        messages,
        analysisData.screenshots || [], // Screenshots as URLs
        analysisData.documents || [], // Documents with content
        userContext,
        previousAnalysis
      );

        console.log('OpenAI analysis completed');
        console.log('OpenAI result:', result);
      } catch (openaiError) {
        console.error('OpenAI analysis failed:', openaiError);
        setStatus('error');
        Alert.alert('Analysis Error', 'Failed to process analysis. Your payment will be refunded automatically.');
        
        setTimeout(() => {
          router.push('/(tabs)');
        }, 3000);
        return;
      }
      
      // Get the analysis record that was created by the OpenAI service
      let analysisRecords;
      try {
        const { data: records, error: fetchError } = await supabase
        .from('person_analyses')
        .select('*')
        .eq('person_id', targetPersonId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1);

        if (fetchError) {
          throw new Error(`Failed to fetch analysis record: ${fetchError.message}`);
        }
        
        if (!records || records.length === 0) {
          throw new Error('No analysis record found');
        }
        
        analysisRecords = records;
      } catch (fetchAnalysisError) {
        console.error('Error fetching analysis record:', fetchAnalysisError);
        Alert.alert('Error', 'Analysis completed but failed to retrieve results.');
        router.push('/(tabs)');
        return;
      }

      const analysis = analysisRecords[0];
      setAnalysisId(analysis.id);
      
      // Check if the analysis indicates a failure/refund scenario
      if (result.overallScore === 0 && result.detailedAnalysis.includes('refunded')) {
        console.log('Analysis failed - updating status to failed');
      } else {
        console.log('Analysis successful - updating status to completed');
      }


      setStatus('completed');

      // Navigate to results after a short delay
      console.log('Navigating to analysis results...');
      setTimeout(() => {
        router.push({
          pathname: '/analysis-results',
          params: { 
            analysisId: analysis.id,
            personName: person.name 
          }
        });
      }, 2000);

    } catch (error) {
      console.error('Full analysis processing error:', error);
      setStatus('error');
      Alert.alert('Analysis Error', 'Failed to process analysis. Please try again.');
      
      // Navigate back to home on error
      setTimeout(() => {
        router.push('/(tabs)');
      }, 3000);
    }
  };

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>Initializing analysis...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.gradient, { paddingTop: insets.top }]}>
        <View style={styles.content}>
          {status === 'processing' && (
            <View style={styles.processingContainer}>
              <View style={styles.iconContainer}>
                <Brain size={64} color="#FFFFFF" />
              </View>
              <ActivityIndicator size="large" color="#FFFFFF" style={{ marginTop: 24 }} />
              <Text style={styles.processingTitle}>Analyzing Your Relationship</Text>
              <Text style={styles.processingSubtitle}>
                Our AI is processing your conversation data with {personName}...
              </Text>
              <View style={styles.stepsList}>
                <Text style={styles.stepText}>✓ Payment confirmed</Text>
                <Text style={styles.stepText}>✓ {products[0].name} activated</Text>
                <Text style={styles.stepText}>🔄 Analyzing conversation patterns</Text>
                <Text style={styles.stepText}>🔄 Generating personality insights</Text>
                <Text style={styles.stepText}>🔄 Creating recommendations</Text>
              </View>
            </View>
          )}

          {status === 'completed' && (
            <View style={styles.completedContainer}>
              <CheckCircle size={64} color="#10B981" />
              <Text style={styles.completedTitle}>Analysis Complete!</Text>
              <Text style={styles.completedSubtitle}>
                Redirecting to your results...
              </Text>
            </View>
          )}

          {status === 'error' && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorTitle}>Analysis Failed</Text>
              <Text style={styles.errorSubtitle}>
                Something went wrong. Please try again.
              </Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  processingContainer: {
    alignItems: 'center',
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  processingTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  processingSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  stepsList: {
    alignItems: 'flex-start',
    gap: 8,
  },
  stepText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  completedContainer: {
    alignItems: 'center',
  },
  completedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  completedSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  errorContainer: {
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#EF4444',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
});