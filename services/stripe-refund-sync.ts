import { supabase } from '@/lib/supabase';

export class StripeRefundSyncService {
  static async syncRefundStatus(): Promise<{ success: boolean; updated: number; errors: number }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        throw new Error('No authentication token found');
      }

      console.log('Calling Stripe refund sync function...');
      
      const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/sync-stripe-refunds`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to sync refund status');
      }

      const data = await response.json();
      console.log('Refund sync completed:', data);
      
      return {
        success: true,
        updated: data.updated_count || 0,
        errors: data.error_count || 0,
      };
    } catch (error) {
      console.error('Refund sync error:', error);
      throw error;
    }
  }
}