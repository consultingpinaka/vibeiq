import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { CircleCheck as CheckCircle, Smartphone, ExternalLink, RefreshCw } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function WebPaymentRedirectScreen() {
  const insets = useSafeAreaInsets();
  const { personId, fromPayment } = useLocalSearchParams<{ personId: string; fromPayment: string }>();
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    console.log('Web redirect screen loaded with params:', { personId, fromPayment });
    
    // Handle post-payment redirect
    handlePostPaymentRedirect();
  }, [isMounted, personId, fromPayment]);

  const handlePostPaymentRedirect = async () => {
    if (!personId || fromPayment !== 'true') {
      console.log('Invalid parameters for post-payment redirect');
      return;
    }

    try {
      console.log('Processing post-payment redirect...');
      
      // Set flag to fetch previous analysis on mobile
      await AsyncStorage.setItem('fetchPreviousAnalysis', 'true');
      
      // For web platform, try to communicate with parent window
      if (typeof window !== 'undefined') {
        // Try to close this tab and redirect parent
        try {
          // Send message to parent window if opened in popup
          if (window.opener && !window.opener.closed) {
            console.log('Sending message to parent window');
            window.opener.postMessage({
              type: 'PAYMENT_SUCCESS',
              personId,
              fromPayment: 'true'
            }, '*');
            
            // Close this popup/tab
            setTimeout(() => {
              window.close();
            }, 1000);
            return;
          }
          
          // If no parent window, redirect current window
          console.log('No parent window, redirecting current window');
          const baseUrl = window.location.origin;
          window.location.href = `${baseUrl}/analysis-processing?personId=${personId}&fromPayment=true`;
          return;
          
        } catch (error) {
          console.error('Web redirect error:', error);
        }
      }
      
      // Fallback: use router navigation
      console.log('Using router navigation as fallback');
      router.push({
        pathname: '/analysis-processing',
        params: { personId, fromPayment: 'true' },
      });
      
    } catch (error) {
      console.error('Post-payment redirect error:', error);
      // Fallback to router navigation
      router.push({
        pathname: '/analysis-processing',
        params: { personId, fromPayment: 'true' },
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Listen for messages from child windows (if this becomes a parent)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'PAYMENT_SUCCESS') {
        console.log('Received payment success message:', event.data);
        router.push({
          pathname: '/analysis-processing',
          params: { 
            personId: event.data.personId, 
            fromPayment: 'true' 
          },
        });
      }
    };
    
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  return (
    <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#10B981', '#059669']} style={[styles.gradient, { paddingTop: insets.top }]}>
        <View style={styles.content}>
          <View style={styles.successContainer}>
            <View style={styles.iconContainer}>
              <CheckCircle size={64} color="#FFFFFF" />
            </View>
            
            <Text style={styles.successTitle}>Payment Successful!</Text>
            <Text style={styles.successSubtitle}>
              Your VibeAI analysis has been purchased successfully.
            </Text>

            {isProcessing ? (
              <View style={styles.redirectContainer}>
                <ActivityIndicator size="large" color="#FFFFFF" />
                <Text style={styles.redirectText}>
                  Processing your payment...
                </Text>
                <Text style={styles.redirectSubtext}>
                  Redirecting to analysis...
                </Text>
              </View>
            ) : (
              <View style={styles.redirectContainer}>
                <CheckCircle size={48} color="#FFFFFF" />
                <Text style={styles.redirectText}>
                  Payment processed successfully
                </Text>
                <Text style={styles.redirectSubtext}>
                  If not redirected automatically, click below
                </Text>
              </View>
            )}

            <View style={styles.actionsContainer}>
              <TouchableOpacity 
                style={styles.primaryButton} 
                onPress={() => router.push({
                  pathname: '/analysis-processing',
                  params: { personId, fromPayment: 'true' },
                })}
              >
                <ExternalLink size={20} color="#10B981" />
                <Text style={styles.primaryButtonText}>Continue to Analysis</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.debugContainer}>
              <Text style={styles.debugText}>
                Debug: personId={personId}, fromPayment={fromPayment}
              </Text>
            </View>
          </View>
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
    paddingHorizontal: 32,
  },
  successContainer: {
    alignItems: 'center',
  },
  iconContainer: {
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 12,
  },
  successSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  redirectContainer: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    padding: 24,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    minHeight: 120,
    justifyContent: 'center',
  },
  redirectText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  redirectSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 8,
    textAlign: 'center',
  },
  actionsContainer: {
    width: '100%',
    gap: 12,
    marginBottom: 32,
  },
  primaryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: '#10B981',
    fontSize: 16,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  instructionsContainer: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 16,
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  stepsList: {
    gap: 8,
  },
  stepText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
  },
  debugContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 8,
    padding: 12,
    width: '100%',
  },
  debugText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
});