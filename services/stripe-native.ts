import { initStripe } from '@stripe/stripe-react-native';
import { supabase } from '@/lib/supabase';

// Initialize Stripe for native platforms
export const initializeStripe = async () => {
  try {
    const publishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
    
    if (!publishableKey || !publishableKey.startsWith('pk_')) {
      console.error('Invalid or missing EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY. Expected format: pk_test_... or pk_live_...');
      console.error('Current value:', publishableKey);
      throw new Error('Stripe publishable key not configured properly');
    }

    await initStripe({
      publishableKey: publishableKey,
      merchantIdentifier: 'merchant.com.vibeiq.app',
      urlScheme: 'myapp',
    });
    console.log('Stripe initialized successfully for native platform');
  } catch (error) {
    console.error('Failed to initialize Stripe:', error);
    throw error;
  }
};

export interface NativeCheckoutRequest {
  priceId: string;
  personId?: string;
  mode: 'payment' | 'subscription';
}

// Re-export useStripe for platform-aware usage
export { useStripe } from '@stripe/stripe-react-native';

export class StripeNativeService {
  static async createPaymentSheet(request: NativeCheckoutRequest): Promise<{
    success: boolean;
    error?: string;
    paymentIntent?: string;
  }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      // Create payment intent on the server
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/stripe-payment-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          price_id: request.priceId,
          mode: request.mode,
          person_id: request.personId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create payment intent');
      }

      const data = await response.json();
      return {
        success: true,
        paymentIntent: data.paymentIntent,
      };
    } catch (error) {
      console.error('Payment sheet creation error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  static async processPayment(
    stripe: any,
    paymentIntentClientSecret: string,
    personId?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Initialize the payment sheet before presenting it
      const { error: initError } = await stripe.initPaymentSheet({
        paymentIntentClientSecret,
        merchantDisplayName: 'VibeIQ',
      });

      if (initError) {
        console.error('Payment sheet initialization error:', initError);
        return {
          success: false,
          error: initError.message || 'Failed to initialize payment sheet',
        };
      }

      // First present the payment sheet to collect card details
      const { error: presentError } = await stripe.presentPaymentSheet();
      
      if (presentError) {
        console.error('Payment sheet presentation error:', presentError);
        return {
          success: false,
          error: presentError.message || 'Payment was cancelled',
        };
      }

      console.log('Payment confirmed successfully');
      return { success: true };
    } catch (error) {
      console.error('Payment processing error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Payment processing failed',
      };
    }
  }
}