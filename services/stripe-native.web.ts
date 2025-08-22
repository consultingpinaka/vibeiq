import { supabase } from '@/lib/supabase';

// Mock initialization for web platform
export const initializeStripe = async () => {
  console.log('Stripe initialization skipped on web platform');
};

export interface NativeCheckoutRequest {
  priceId: string;
  personId?: string;
  mode: 'payment' | 'subscription';
}

// Mock useStripe hook for web platform
export const useStripe = () => {
  return null;
};

export class StripeNativeService {
  static async createPaymentSheet(request: NativeCheckoutRequest): Promise<{
    success: boolean;
    error?: string;
    paymentIntent?: string;
  }> {
    return {
      success: false,
      error: 'Native payment sheets not available on web platform',
    };
  }

  static async processPayment(
    stripe: any,
    paymentIntentClientSecret: string,
    personId?: string
  ): Promise<{ success: boolean; error?: string }> {
    return {
      success: false,
      error: 'Native payment processing not available on web platform',
    };
  }
}