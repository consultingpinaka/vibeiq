import { supabase } from '@/lib/supabase';

export interface RefundRequest {
  customerId: string;
  paymentIntentId: string;
  amount: number;
  reason: string;
}

export class RefundService {
  static async processRefund(refundRequest: RefundRequest): Promise<{ success: boolean; error?: string }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/stripe-refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(refundRequest),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to process refund');
      }

      const data = await response.json();
      return { success: true, ...data };
    } catch (error) {
      console.error('Refund processing error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown refund error' 
      };
    }
  }

  static async getLatestPaymentForUser(): Promise<{ paymentIntentId: string; amount: number; customerId: string } | null> {
    try {
      const { data: orders, error } = await supabase
        .from('stripe_user_orders')
        .select('*')
        .eq('order_status', 'completed')
        .order('order_date', { ascending: false })
        .limit(1);

      if (error || !orders || orders.length === 0) {
        return null;
      }

      const latestOrder = orders[0];
      return {
        paymentIntentId: latestOrder.payment_intent_id,
        amount: latestOrder.amount_total,
        customerId: latestOrder.customer_id,
      };
    } catch (error) {
      console.error('Error fetching latest payment:', error);
      return null;
    }
  }
}