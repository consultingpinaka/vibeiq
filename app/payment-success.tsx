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
import { CircleCheck as CheckCircle, Chrome as Home, Receipt } from 'lucide-react-native';
import { StripeService } from '@/services/stripe';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { products } from '@/src/stripe-config';

export default function PaymentSuccessScreen() {
  const insets = useSafeAreaInsets();
  const { personId, fromPayment } = useLocalSearchParams<{ personId: string; fromPayment: string }>();
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [subscription, setSubscription] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const router = useRouter();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    loadPaymentData();
    
    // If we have personId and fromPayment, automatically start analysis processing
    if (personId && fromPayment === 'true') {
      console.log('Payment success - starting analysis with personId:', personId);
      console.log('Redirecting to analysis processing immediately...');
      
      // For web, try to close tab and redirect parent
      if (Platform.OS === 'web') {
        try {
          // If opened in popup, send message to parent and close
          if (window.opener && !window.opener.closed) {
            console.log('Sending message to parent window and closing popup');
            window.opener.postMessage({
              type: 'PAYMENT_SUCCESS',
              personId,
              fromPayment: 'true'
            }, '*');
            
            setTimeout(() => {
              window.close();
            }, 1000);
            return;
          }
        } catch (error) {
          console.error('Error handling popup close:', error);
        }
      }
      
      // Immediate redirect for mobile or if not in popup
      const timer = setTimeout(async () => {
        // Set flag to fetch previous analysis for mobile
        await AsyncStorage.setItem('fetchPreviousAnalysis', 'true');
        
        console.log('Executing redirect to analysis processing');
        router.push({
          pathname: '/analysis-processing',
          params: { 
            personId: personId as string,
            fromPayment: 'true'
          }
        });
      }, 1000); // Reduced to 1 second
      
      return () => clearTimeout(timer);
    }
  }, [isMounted, personId, fromPayment]);

  const loadPaymentData = async () => {
    try {
      const [subscriptionData, ordersData] = await Promise.all([
        StripeService.getUserSubscription(),
        StripeService.getUserOrders(),
      ]);
      setSubscription(subscriptionData);
      setOrders(ordersData);
    } catch (error) {
      console.error('Error loading payment data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const goHome = () => {
    router.push('/(tabs)');
  };

  const viewOrders = () => {
    router.push('/(tabs)/orders');
  };

  const vibeAIProduct = products[0]; // VibeAI product
  const latestOrder = orders.length > 0 ? orders[0] : null;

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
              Thank you for purchasing {vibeAIProduct.name}. Your payment has been processed successfully.
            </Text>

            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.loadingText}>Loading your purchase details...</Text>
              </View>
            ) : (
              <View style={styles.detailsContainer}>
                <Text style={styles.detailsTitle}>Purchase Details</Text>
                <View style={styles.detailsCard}>
                  <Text style={styles.productName}>{vibeAIProduct.name}</Text>
                  <Text style={styles.productDescription}>
                    {vibeAIProduct.description}
                  </Text>
                  
                  {latestOrder && (
                    <View style={styles.subscriptionInfo}>
                      <Text style={styles.subscriptionLabel}>Amount Paid:</Text>
                      <Text style={styles.subscriptionValue}>
                        {vibeAIProduct.price}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            <View style={styles.actionsContainer}>
              <TouchableOpacity style={styles.primaryButton} onPress={goHome}>
                <Home size={20} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>Go to Home</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryButton} onPress={viewOrders}>
                <Receipt size={20} color="#10B981" />
                <Text style={styles.secondaryButtonText}>View Orders</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.nextStepsContainer}>
              <Text style={styles.nextStepsTitle}>What's Next?</Text>
              <View style={styles.stepsList}>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>1</Text>
                  </View>
                  <Text style={styles.stepText}>Start a new relationship analysis from the home screen</Text>
                </View>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>2</Text>
                  </View>
                  <Text style={styles.stepText}>Upload your conversation data for analysis</Text>
                </View>
                <View style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>3</Text>
                  </View>
                  <Text style={styles.stepText}>Receive comprehensive relationship insights</Text>
                </View>
              </View>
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
  loadingContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  loadingText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 8,
  },
  detailsContainer: {
    width: '100%',
    marginBottom: 32,
  },
  detailsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
    textAlign: 'center',
  },
  detailsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  productName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  productDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
    marginBottom: 16,
  },
  subscriptionInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subscriptionLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  subscriptionValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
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
  secondaryButton: {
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
  secondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  nextStepsContainer: {
    width: '100%',
  },
  nextStepsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  stepsList: {
    gap: 12,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#10B981',
  },
  stepText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    flex: 1,
    lineHeight: 20,
  },
});