import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { StripeProvider } from '@/components/StripeProvider';
import { initializeStripe } from '@/services/stripe-native';

export default function RootLayout() {
  useFrameworkReady();
  const router = useRouter();

  useEffect(() => {
    // Initialize Stripe for native platforms
    initializeStripe();

    const handleDeepLink = (url: string) => {
      console.log('Deep link received:', url);
      
      // Parse the URL
      const parsed = Linking.parse(url);
      console.log('Parsed deep link:', parsed);
      
      if (parsed.path === 'payment-success') {
        // Extract query parameters
        const personId = parsed.queryParams?.personId as string;
        const fromPayment = parsed.queryParams?.fromPayment as string;
        
        console.log('Payment success deep link params:', { personId, fromPayment });
        
        if (personId && fromPayment === 'true') {
          // Set flag for analysis processing and navigate
          console.log('Navigating to analysis processing...');
          // Store flag for mobile analysis processing
          import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
            AsyncStorage.setItem('fetchPreviousAnalysis', 'true');
          });
          
          router.replace({
            pathname: '/analysis-processing',
            params: { personId, fromPayment: 'true' }
          });
        } else {
          // Navigate to payment success page
          console.log('Navigating to payment success page...');
          router.replace({
            pathname: '/payment-success',
            params: { personId, fromPayment }
          });
        }
      } else if (parsed.path === 'reset-password') {
        // Handle password reset deep links
        router.replace('/reset-password');
      } else if (parsed.path === 'web-payment-redirect') {
        // Handle web payment redirect
        const personId = parsed.queryParams?.personId as string;
        const fromPayment = parsed.queryParams?.fromPayment as string;
        
        console.log('Web payment redirect params:', { personId, fromPayment });
        
        // Navigate to web payment redirect screen which will handle internal routing
        router.replace({
          pathname: '/web-payment-redirect',
          params: { personId, fromPayment }
        });
      }
    };

    // Handle initial URL if app was opened via deep link
    Linking.getInitialURL().then((url) => {
      if (url) {
        console.log('Initial URL detected:', url);
        handleDeepLink(url);
      }
    });

    // Listen for incoming deep links while app is running
    const subscription = Linking.addEventListener('url', ({ url }) => {
      console.log('Deep link event received:', url);
      handleDeepLink(url);
    });

    return () => subscription?.remove();
  }, []);

  return (
    <StripeProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="person-details" />
        <Stack.Screen name="analysis-upload" />
        <Stack.Screen name="analysis-processing" />
        <Stack.Screen name="analysis-results" />
        <Stack.Screen name="payment-success" />
        <Stack.Screen name="web-payment-redirect" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </StripeProvider>
  );
}