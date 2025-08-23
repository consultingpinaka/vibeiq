import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Camera, MessageSquare, Send, X, FileText, ArrowLeft } from 'lucide-react-native';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { StripeService } from '@/services/stripe';
import { StripeNativeService } from '@/services/stripe-native';
import { useStripe } from '@/services/stripe-native';
import { products } from '@/src/stripe-config';

export default function AnalysisUploadScreen() {
  const insets = useSafeAreaInsets();
  const { personId } = useLocalSearchParams<{ personId: string }>();
  const stripe = useStripe();
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const router = useRouter();

  const goHome = () => {
    router.push('/(tabs)');
  };

  const pickImages = async () => {
    if (screenshots.length >= 10) {
      Alert.alert('Limit Reached', 'You can upload up to 10 screenshots');
      return;
    }

    try {
      // Request both media library and camera permissions for production
      const [mediaLibraryPermission, cameraPermission] = await Promise.all([
        ImagePicker.requestMediaLibraryPermissionsAsync(),
        ImagePicker.requestCameraPermissionsAsync()
      ]);
      
      if (mediaLibraryPermission.status !== 'granted') {
        Alert.alert(
          'Permission Required', 
          'VibeIQ needs access to your photo library to upload conversation screenshots. Please enable photo library access in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => ImagePicker.requestMediaLibraryPermissionsAsync() }
          ]
        );
        return;
      }

      // Enhanced image picker configuration for production
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [9, 16], // Common phone screenshot aspect ratio
        quality: 0.8,
        allowsMultipleSelection: false,
        exif: false, // Remove EXIF data for privacy
        base64: false, // Don't include base64 to save memory
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newScreenshot = result.assets[0].uri;
        console.log('Screenshot selected:', newScreenshot);
        setScreenshots(prev => [...prev, newScreenshot]);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert(
        'Upload Error', 
        'Failed to select image. Please check your permissions and try again.',
        [
          { text: 'OK' },
          { text: 'Check Permissions', onPress: () => ImagePicker.requestMediaLibraryPermissionsAsync() }
        ]
      );
    }
  };

  const removeScreenshot = (index: number) => {
    setScreenshots(prev => prev.filter((_, i) => i !== index));
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ 
        type: ['text/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true 
      });

      if (result.canceled) {
        console.log('Document selection cancelled');
        return;
      }

      const document = result.assets[0];
      console.log('Selected document:', document);
      
      // Read document content based on platform and file type
      let content = null;
      
      if (document.mimeType?.startsWith('text/') || document.name.endsWith('.txt')) {
        if (Platform.OS === 'web') {
          // For web, use File API to read content
          try {
            console.log('Reading text file content on web for:', document.name);
            const response = await fetch(document.uri);
            const blob = await response.blob();
            content = await blob.text();
            console.log('Web: Read content length:', content?.length || 0);
          } catch (error) {
            console.error('Web: Error reading document content:', error);
          }
        } else {
          // For native platforms, use FileSystem
          try {
            console.log('Reading text file content on native for:', document.name);
            content = await FileSystem.readAsStringAsync(document.uri);
            console.log('Native: Read content length:', content?.length || 0);
          } catch (error) {
            console.error('Native: Error reading document content:', error);
          }
        }
      }
      
      const documentWithContent = {
        ...document,
        content,
        hasContent: !!content,
        platform: Platform.OS,
      };
      
      console.log('Adding document:', {
        name: document.name,
        size: document.size,
        mimeType: document.mimeType,
        hasContent: !!content,
        contentLength: content?.length || 0,
        platform: Platform.OS
      });
      
      setDocuments(prev => [...prev, documentWithContent]);
    } catch (error) {
      console.error('Error picking document:', error);
      Alert.alert('Error', 'Failed to select document. Please try again.');
    }
  };

  const removeDocument = (index: number) => {
    setDocuments(prev => prev.filter((_, i) => i !== index));
  };

  const handleAnalyze = () => {
    if (screenshots.length === 0 && documents.length === 0 && !additionalDetails.trim()) {
      Alert.alert('No Content', 'Please add screenshots, documents, or additional details to analyze.');
      return;
    }
    
    // Show payment modal
    setShowPayment(true);
  };

  const handlePayment = async () => {
    setIsProcessingPayment(true);
    try {
      // First, save documents to Supabase before payment
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      // Save documents to database
      const savedDocuments = [];
      for (const doc of documents) {
        try {
          console.log('Saving document to Supabase:', doc.name);
          const { data: savedDoc, error: docError } = await supabase
            .from('documents')
            .insert({
              user_id: user.id,
              person_id: personId,
              file_name: doc.name,
              file_size: doc.size || null,
              mime_type: doc.mimeType || null,
              content: doc.content || null,
              file_url: doc.uri || null,
              metadata: {
                hasContent: !!doc.content,
                platform: Platform.OS,
                uploadedAt: new Date().toISOString(),
              },
            })
            .select()
            .single();

          if (docError) {
            console.error('Error saving document:', docError);
            throw new Error(`Failed to save document ${doc.name}: ${docError.message}`);
          } else {
            console.log('Document saved successfully:', savedDoc.id);
            savedDocuments.push(savedDoc);
          }
        } catch (error) {
          console.error('Error saving document:', error);
          Alert.alert('Error', `Failed to save document ${doc.name}. Please try again.`);
          return;
        }
      }

      const product = products[0]; // VibeAI product
      
      // Store analysis data before payment
      const analysisData = {
        personId,
        screenshots,
        documents: savedDocuments.map(doc => ({
          id: doc.id,
          name: doc.file_name,
          size: doc.file_size,
          mimeType: doc.mime_type,
          content: doc.content,
          uri: doc.file_url,
          hasContent: !!doc.content
        })),
        additionalDetails: additionalDetails.trim() || null,
      };
      
      console.log('Storing analysis data:', {
        personId,
        screenshotsCount: screenshots.length,
        documentsCount: savedDocuments.length,
        documentsWithContent: savedDocuments.filter(d => d.content).length,
        hasAdditionalDetails: !!additionalDetails.trim()
      });
      
      try {
        await AsyncStorage.setItem('pendingAnalysis', JSON.stringify(analysisData));
        console.log('Analysis data stored successfully in AsyncStorage');
      } catch (storageError) {
        console.error('Failed to store analysis data:', storageError);
        Alert.alert('Error', 'Failed to prepare analysis data. Please try again.');
        return;
      }
      
      // Also store that we need to fetch previous analysis
      try {
        await AsyncStorage.setItem('fetchPreviousAnalysis', 'true');
        console.log('Previous analysis fetch flag set');
      } catch (flagError) {
        console.error('Failed to set previous analysis flag:', flagError);
      }

      // Use native payment sheet for iOS/Android, web checkout for web
      if (Platform.OS !== 'web' && stripe) {
        console.log('Using native Stripe payment sheet');
        
        // Create payment intent for native payment
        const paymentResult = await StripeNativeService.createPaymentSheet({
          priceId: product.priceId,
          personId,
          mode: product.mode,
        });

        if (!paymentResult.success || !paymentResult.paymentIntent) {
          Alert.alert('Payment Error', paymentResult.error || 'Failed to create payment');
          return;
        }

        // Process payment with native payment sheet
        const confirmResult = await StripeNativeService.processPayment(
          stripe,
          paymentResult.paymentIntent,
          personId
        );

        if (confirmResult.success) {
          console.log('Native payment successful, navigating to analysis processing');
          router.push({
            pathname: '/analysis-processing',
            params: { 
              personId: personId as string,
              fromPayment: 'true'
            }
          });
        } else {
          Alert.alert('Payment Failed', confirmResult.error || 'Payment was not completed');
        }
      } else {
        console.log('Using web checkout for web platform');
        
        // Use web checkout for web platform
        const isWeb = Platform.OS === 'web';
        const successUrl = isWeb 
          ? `${window.location.origin}/web-payment-redirect?personId=${personId}&fromPayment=true`
          : `myapp://payment-success?personId=${personId}&fromPayment=true`;
        const cancelUrl = isWeb
          ? `${window.location.origin}/analysis-upload?personId=${personId}`
          : `myapp://analysis-upload?personId=${personId}`;

        const checkoutResult = await StripeService.createCheckoutSession({
          priceId: product.priceId,
          successUrl,
          cancelUrl,
          mode: product.mode,
        });

        if (checkoutResult && checkoutResult.url) {
          const { url } = checkoutResult;
          
          if (Platform.OS === 'web') {
            // Web: Open in popup window
            if (window.open) {
              const popup = window.open(url, 'stripe-checkout', 'width=600,height=700,scrollbars=yes,resizable=yes');
            
              // Listen for payment completion message
              const handleMessage = (event: MessageEvent) => {
                if (event.data.type === 'PAYMENT_SUCCESS') {
                  console.log('Received payment success message, redirecting to analysis');
                  popup?.close();
                  window.removeEventListener('message', handleMessage);
                
                  // Redirect to analysis processing
                  router.push({
                    pathname: '/analysis-processing',
                    params: { 
                      personId: event.data.personId,
                      fromPayment: 'true'
                    }
                  });
                }
              };
            
              window.addEventListener('message', handleMessage);
            
              // Cleanup listener if popup is closed manually
              const checkClosed = setInterval(() => {
                if (popup?.closed) {
                  clearInterval(checkClosed);
                  window.removeEventListener('message', handleMessage);
                }
              }, 1000);
            } else {
              // Fallback: redirect current window
              console.log('window.open not available, using window.location.href');
              window.location.href = url;
            }
          } else {
            // Mobile: Use Linking to open in same app context
            console.log('Opening payment URL with Linking for mobile platform');
            await Linking.openURL(url);
          }
        } else {
          console.error('Failed to create checkout session:', checkoutResult);
          Alert.alert('Error', 'Failed to create payment session. Please try again.');
        }
      }
    } catch (error) {
      console.error('Payment error:', error);
      Alert.alert(
        'Payment Error',
        `Failed to start payment process: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const processAnalysisWithoutPayment = async () => {
    if (screenshots.length === 0 && documents.length === 0 && !additionalDetails.trim()) {
      Alert.alert('No Content', 'Please add screenshots, documents, or additional details to analyze.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      // Get person details
      const { data: person, error: personError } = await supabase
        .from('persons')
        .select('*')
        .eq('id', personId)
        .eq('user_id', user.id)
        .single();

      if (personError || !person) {
        Alert.alert('Error', 'Person not found');
        return;
      }

      // Create person analysis record
      const { data: analysis, error: analysisError } = await supabase
        .from('person_analyses')
        .insert({
          user_id: user.id,
          person_id: personId,
          chat_screenshots: screenshots,
          chat_text_file_url: null,
          additional_details: additionalDetails.trim() || null,
          status: 'processing',
        })
        .select()
        .single();

      if (analysisError) {
        throw analysisError;
      }

      // Get user details for context
      const { data: userProfile } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

      // Prepare data for OpenAI analysis
      const messages = [];
      if (additionalDetails.trim()) {
        messages.push(additionalDetails.trim());
      }

      const userContext = {
        name: userProfile?.name || 'User',
        age: userProfile?.age || 25,
        relationshipStatus: userProfile?.relationship_status || 'single',
        relationshipDuration: userProfile?.relationship_duration,
        additionalDetails: `Analyzing relationship with ${person.name} (${person.age} years old, ${person.relationship_type} relationship). ${person.more_about_person || ''}`,
      };

      // Call OpenAI for analysis
      const result = await OpenAIService.analyzeRelationship(
        personId,
        messages,
        screenshots,
        documents,
        userContext
      );

      // Update analysis with results
      await supabase
        .from('person_analyses')
        .update({
          analysis_result: result,
          status: 'completed',
        })
        .eq('id', analysis.id);

      // Navigate to results
      router.push({
        pathname: '/analysis-results',
        params: { 
          analysisId: analysis.id,
          personName: person.name 
        }
      });

    } catch (error) {
      console.error('Analysis error:', error);
      Alert.alert('Error', 'Failed to analyze relationship data. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const processAnalysis = async () => {
    if (screenshots.length === 0 && documents.length === 0 && !additionalDetails.trim()) {
      Alert.alert('No Content', 'Please add screenshots, documents, or additional details to analyze.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      // Get person details
      const { data: person, error: personError } = await supabase
        .from('persons')
        .select('*')
        .eq('id', personId)
        .eq('user_id', user.id)
        .single();

      if (personError || !person) {
        Alert.alert('Error', 'Person not found');
        return;
      }

      // Create person analysis record
      const { data: analysis, error: analysisError } = await supabase
        .from('person_analyses')
        .insert({
          user_id: user.id,
          person_id: personId,
          chat_screenshots: screenshots,
          chat_text_file_url: null,
          additional_details: additionalDetails.trim() || null,
          status: 'processing',
        })
        .select()
        .single();

      if (analysisError) {
        throw analysisError;
      }

      // Get user details for context
      const { data: userProfile } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

      // Prepare data for OpenAI analysis
      const messages = [];
      if (additionalDetails.trim()) {
        messages.push(additionalDetails.trim());
      }

      const userContext = {
        name: userProfile?.name || 'User',
        age: userProfile?.age || 25,
        relationshipStatus: userProfile?.relationship_status || 'single',
        relationshipDuration: userProfile?.relationship_duration,
        additionalDetails: `Analyzing relationship with ${person.name} (${person.age} years old, ${person.relationship_type} relationship). ${person.more_about_person || ''}`,
      };

      // Call OpenAI for analysis
      const result = await OpenAIService.analyzeRelationship(
        personId,
        messages,
        screenshots,
        documents,
        userContext
      );

      // Update analysis with results
      await supabase
        .from('person_analyses')
        .update({
          analysis_result: result,
          status: 'completed',
        })
        .eq('id', analysis.id);

      // Navigate to results
      router.push({
        pathname: '/analysis-results',
        params: { 
          analysisId: analysis.id,
          personName: person.name 
        }
      });

    } catch (error) {
      console.error('Analysis error:', error);
      Alert.alert('Error', 'Failed to analyze relationship data. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePaymentOld = async () => {
    setIsProcessingPayment(true);
    try {
      // First, save documents to Supabase before payment
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'No authenticated user found');
        return;
      }

      // Save documents to database
      const savedDocuments = [];
      for (const doc of documents) {
        try {
          console.log('Saving document to Supabase:', doc.name);
          const { data: savedDoc, error: docError } = await supabase
            .from('documents')
            .insert({
              user_id: user.id,
              person_id: personId,
              file_name: doc.name,
              file_size: doc.size || null,
              mime_type: doc.mimeType || null,
              content: doc.content || null,
              file_url: doc.uri || null,
              metadata: {
                hasContent: !!doc.content,
                platform: Platform.OS,
                uploadedAt: new Date().toISOString(),
              },
            })
            .select()
            .single();

          if (docError) {
            console.error('Error saving document:', docError);
            throw new Error(`Failed to save document ${doc.name}: ${docError.message}`);
          } else {
            console.log('Document saved successfully:', savedDoc.id);
            savedDocuments.push(savedDoc);
          }
        } catch (error) {
          console.error('Error saving document:', error);
          Alert.alert('Error', `Failed to save document ${doc.name}. Please try again.`);
          return;
        }
      }

      const product = products[0]; // VibeAI product
      
      // Use deep link for mobile app, web URL for web
      const isWeb = typeof window !== 'undefined';
      const successUrl = isWeb 
        ? `${window.location.origin}/web-payment-redirect?personId=${personId}&fromPayment=true`
        : `myapp://payment-success?personId=${personId}&fromPayment=true`;
      const cancelUrl = isWeb
        ? `${window.location.origin}/analysis-upload?personId=${personId}`
        : `myapp://analysis-upload?personId=${personId}`;

      const checkoutResult = await StripeService.createCheckoutSession({
        priceId: product.priceId,
        successUrl,
        cancelUrl,
        mode: product.mode,
      });

      if (checkoutResult && checkoutResult.url) {
        const { url } = checkoutResult;
        
        // Store analysis data in session storage for after payment
        const analysisData = {
          personId,
          screenshots,
          documents: savedDocuments.map(doc => ({
            id: doc.id,
            name: doc.file_name,
            size: doc.file_size,
            mimeType: doc.mime_type,
            content: doc.content,
            uri: doc.file_url,
            hasContent: !!doc.content
          })),
          additionalDetails: additionalDetails.trim() || null,
        };
        
        console.log('Storing analysis data:', {
          personId,
          screenshotsCount: screenshots.length,
          documentsCount: savedDocuments.length,
          documentsWithContent: savedDocuments.filter(d => d.content).length,
          hasAdditionalDetails: !!additionalDetails.trim()
        });
        
        try {
          await AsyncStorage.setItem('pendingAnalysis', JSON.stringify(analysisData));
          console.log('Analysis data stored successfully in AsyncStorage');
        } catch (storageError) {
          console.error('Failed to store analysis data:', storageError);
          Alert.alert('Error', 'Failed to prepare analysis data. Please try again.');
          return;
        }
        
        // Also store that we need to fetch previous analysis
        try {
          await AsyncStorage.setItem('fetchPreviousAnalysis', 'true');
          console.log('Previous analysis fetch flag set');
        } catch (flagError) {
          console.error('Failed to set previous analysis flag:', flagError);
        }
        
        // Redirect to Stripe checkout - open in new tab for web, same window for mobile
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          // Web: Open in popup window
          if (window.open) {
            const popup = window.open(url, 'stripe-checkout', 'width=600,height=700,scrollbars=yes,resizable=yes');
          
            // Listen for payment completion message
            const handleMessage = (event: MessageEvent) => {
              if (event.data.type === 'PAYMENT_SUCCESS') {
                console.log('Received payment success message, redirecting to analysis');
                popup?.close();
                window.removeEventListener('message', handleMessage);
              
                // Redirect to analysis processing
                router.push({
                  pathname: '/analysis-processing',
                  params: { 
                    personId: event.data.personId,
                    fromPayment: 'true'
                  }
                });
              }
            };
          
            window.addEventListener('message', handleMessage);
          
            // Cleanup listener if popup is closed manually
            const checkClosed = setInterval(() => {
              if (popup?.closed) {
                clearInterval(checkClosed);
                window.removeEventListener('message', handleMessage);
              }
            }, 1000);
          } else {
            // Fallback: redirect current window
            console.log('window.open not available, using window.location.href');
            window.location.href = url;
          }
          
        } else {
          // Mobile: Use Linking to open in same app context
          console.log('Opening payment URL with Linking for mobile platform');
          await Linking.openURL(url);
        }
      } else {
        console.error('Failed to create checkout session:', checkoutResult);
        Alert.alert('Error', 'Failed to create payment session. Please try again.');
      }
    } catch (error) {
      console.error('Payment error:', error);
      Alert.alert(
        'Payment Error',
        `Failed to start payment process: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const PaymentModal = () => (
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <Text style={styles.modalTitle}>Analysis Payment Required</Text>
        <Text style={styles.modalDescription}>
          To get your personalized relationship analysis, a one-time payment of {products[0].price} is required.
        </Text>
        
        <View style={styles.analysisPreview}>
          <Text style={styles.previewTitle}>What you'll get:</Text>
          <View style={styles.featuresList}>
            <Text style={styles.featureItem}>• Complete relationship analysis</Text>
            <Text style={styles.featureItem}>• Personality insights</Text>
            <Text style={styles.featureItem}>• Communication assessment</Text>
            <Text style={styles.featureItem}>• Actionable recommendations</Text>
          </View>
        </View>

        <View style={styles.modalActions}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setShowPayment(false)}
            disabled={isProcessingPayment}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.payButton, isProcessingPayment && styles.payButtonDisabled]}
            onPress={handlePayment}
            disabled={isProcessingPayment}
          >
            {isProcessingPayment ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.payButtonText}>Pay {products[0].price}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <SafeAreaView style={[styles.flex, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity style={styles.backButton} onPress={goHome}>
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <View style={styles.iconContainer}>
            <MessageSquare size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>VibeIQ</Text>
          <Text style={styles.headerSubtitle}>
            Share your conversations for analysis
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.form}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Camera size={20} color="#8B5CF6" />
              <Text style={styles.sectionTitle}>Chat Screenshots</Text>
              <Text style={styles.sectionCount}>({screenshots.length}/10)</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Upload screenshots of your conversations for better analysis
            </Text>
            
            <View style={styles.permissionNote}>
              <Text style={styles.permissionText}>
                📱 Make sure to allow photo library access when prompted
              </Text>
            </View>
            
            <TouchableOpacity 
              style={[styles.uploadButton, screenshots.length >= 10 && styles.uploadButtonDisabled]} 
              onPress={pickImages}
              disabled={screenshots.length >= 10}
            >
              <Camera size={24} color={screenshots.length >= 10 ? "#9CA3AF" : "#8B5CF6"} />
              <Text style={[styles.uploadButtonText, screenshots.length >= 10 && styles.uploadButtonTextDisabled]}>
                {screenshots.length >= 10 ? 'Maximum reached' : 'Upload Screenshot'}
              </Text>
            </TouchableOpacity>

            {screenshots.length > 0 && (
              <View style={styles.screenshotGrid}>
                {screenshots.map((screenshot, index) => (
                  <View key={index} style={styles.screenshotContainer}>
                    <Image source={{ uri: screenshot }} style={styles.screenshot} />
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => removeScreenshot(index)}
                    >
                      <X size={12} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <FileText size={20} color="#8B5CF6" />
              <Text style={styles.sectionTitle}>Documents</Text>
            </View>
            <Text style={styles.sectionDescription}>
              Upload text files, PDFs, or other documents containing conversation data
            </Text>
            
            <View style={styles.hintCard}>
              <Text style={styles.hintTitle}>💡 WhatsApp Chat Export</Text>
              <Text style={styles.hintText}>
                To export WhatsApp chats: Open chat → Tap contact/group name → Export Chat → Without Media → Save as text file
              </Text>
            </View>
            
            <TouchableOpacity style={styles.uploadButton} onPress={pickDocument}>
              <FileText size={24} color="#8B5CF6" />
              <Text style={styles.uploadButtonText}>Upload Document</Text>
            </TouchableOpacity>

            {documents.length > 0 && (
              <View style={styles.documentList}>
                {documents.map((doc, index) => (
                  <View key={index} style={styles.documentItem}>
                    <FileText size={20} color="#6B7280" />
                    <View style={styles.documentInfo}>
                      <Text style={styles.documentName} numberOfLines={1}>
                        {doc.name}
                      </Text>
                      <Text style={styles.documentSize}>
                        {(doc.size / 1024).toFixed(1)} KB {doc.hasContent ? '(Content loaded)' : '(File only)'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.removeDocumentButton}
                      onPress={() => removeDocument(index)}
                    >
                      <X size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Additional Details</Text>
            <Text style={styles.sectionDescription}>
              Add conversation text or any other context you have
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={additionalDetails}
              onChangeText={setAdditionalDetails}
              placeholder="Paste conversation text, describe the situation, specific concerns, or questions you have about this relationship..."
              placeholderTextColor="#6B7280"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity
            style={[styles.analyzeButton, isAnalyzing && styles.analyzeButtonDisabled]}
            onPress={handleAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Send size={20} color="#FFFFFF" />
                <Text style={styles.analyzeButtonText}>Analyze Relationship</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      
      {showPayment && <PaymentModal />}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingBottom: 8,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 40,
    left: 24,
    zIndex: 1,
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 20,
  },
  headerContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 2,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    marginTop: -16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
  },
  sectionCount: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderWidth: 2,
    borderColor: '#8B5CF6',
    borderRadius: 12,
    borderStyle: 'dashed',
    backgroundColor: '#F8FAFC',
  },
  uploadButtonDisabled: {
    borderColor: '#9CA3AF',
    backgroundColor: '#F3F4F6',
  },
  uploadButtonText: {
    color: '#8B5CF6',
    fontSize: 16,
    fontWeight: '500',
  },
  uploadButtonTextDisabled: {
    color: '#9CA3AF',
  },
  screenshotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  screenshotContainer: {
    position: 'relative',
  },
  screenshot: {
    width: 80,
    height: 80,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  documentList: {
    marginTop: 16,
    gap: 12,
  },
  documentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
  },
  documentInfo: {
    flex: 1,
  },
  documentName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 2,
  },
  documentSize: {
    fontSize: 12,
    color: '#6B7280',
  },
  removeDocumentButton: {
    padding: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    backgroundColor: '#F9FAFB',
  },
  textArea: {
    height: 100,
    fontSize: 14,
  },
  analyzeButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  analyzeButtonDisabled: {
    opacity: 0.6,
  },
  analyzeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    margin: 24,
    maxWidth: 400,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
    boxShadow: '0px 4px 16px rgba(0,0,0,0.3)',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  analysisPreview: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  featuresList: {
    gap: 8,
  },
  featureItem: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
  payButton: {
    flex: 1,
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  payButtonDisabled: {
    opacity: 0.6,
  },
  payButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  hintCard: {
    backgroundColor: '#F0F9FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  hintTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0C4A6E',
    marginBottom: 8,
    lineHeight: 18,
  },
  hintText: {
    fontSize: 12,
    color: '#0C4A6E',
    lineHeight: 18,
  },
  permissionNote: {
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  permissionText: {
    fontSize: 12,
    color: '#92400E',
    textAlign: 'center',
    fontWeight: '500',
  },
});