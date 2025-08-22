import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY');

if (!stripeSecret || !stripeSecret.startsWith('sk_')) {
  console.error('STRIPE_SECRET_KEY environment variable is not set or invalid. Expected format: sk_test_... or sk_live_...');
  throw new Error('Stripe configuration error: STRIPE_SECRET_KEY not found or invalid format');
}

const stripe = new Stripe(stripeSecret, {
  appInfo: {
    name: 'Bolt Integration - Refund Sync',
    version: '1.0.0',
  },
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

Deno.serve(async (req) => {
  try {
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 200,
        headers: corsHeaders,
      });
    }

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Authenticate user
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: getUserError,
    } = await supabase.auth.getUser(token);

    if (getUserError || !user) {
      return new Response(JSON.stringify({ error: 'Failed to authenticate user' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Starting refund sync for user: ${user.id}`);

    // Get customer ID for this user
    const { data: customer, error: customerError } = await supabase
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .single();

    if (customerError || !customer) {
      console.log('No Stripe customer found for user');
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No Stripe customer found',
        updated_count: 0,
        error_count: 0
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get all non-refunded orders for this customer
    const { data: orders, error: ordersError } = await supabase
      .from('stripe_orders')
      .select('id, payment_intent_id, amount_total, created_at, refunded')
      .eq('customer_id', customer.customer_id)
      .eq('refunded', false)
      .order('created_at', { ascending: false });

    if (ordersError) {
      console.error('Error fetching orders:', ordersError);
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No orders found or permission error',
        updated_count: 0,
        error_count: 0,
        error_details: ordersError.message
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!orders || orders.length === 0) {
      console.log('No non-refunded orders found for customer');
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No orders to sync',
        updated_count: 0,
        error_count: 0
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Found ${orders.length} orders to check for refunds`);

    let updatedCount = 0;
    let errorCount = 0;

    // Check each order for refunds in Stripe
    for (const order of orders) {
      try {
        console.log(`Checking refunds for payment intent: ${order.payment_intent_id}`);
        
        // Get refunds for this payment intent from Stripe
        const refunds = await stripe.refunds.list({
          payment_intent: order.payment_intent_id,
          limit: 100, // Get all refunds for this payment
        });

        console.log(`Found ${refunds.data.length} refunds for payment intent ${order.payment_intent_id}`);

        if (refunds.data.length > 0) {
          // Calculate total refunded amount
          const totalRefunded = refunds.data.reduce((sum, refund) => {
            return refund.status === 'succeeded' ? sum + refund.amount : sum;
          }, 0);

          const isFullyRefunded = totalRefunded >= order.amount_total;
          const latestRefund = refunds.data[0]; // Most recent refund

          console.log(`Payment ${order.payment_intent_id}: Total refunded ${totalRefunded}, Order total ${order.amount_total}, Fully refunded: ${isFullyRefunded}`);

          if (isFullyRefunded) {
            // Update stripe_orders table
            const { error: updateOrderError } = await supabase
              .from('stripe_orders')
              .update({
                refunded: true,
                refunded_at: new Date(latestRefund.created * 1000).toISOString(),
                refund_reason: latestRefund.reason || 'Customer requested refund',
              })
              .eq('payment_intent_id', order.payment_intent_id);

            if (updateOrderError) {
              console.error(`Error updating order ${order.id}:`, updateOrderError);
              errorCount++;
            } else {
              console.log(`Successfully updated order ${order.id} refund status`);
              updatedCount++;

              // Find and update related person_analyses
              // Match by user and date proximity (within 24 hours of order)
              const orderDate = new Date(order.created_at);
              const startDate = new Date(orderDate.getTime() - 24 * 60 * 60 * 1000);
              const endDate = new Date(orderDate.getTime() + 24 * 60 * 60 * 1000);

              const { data: relatedAnalyses, error: analysesError } = await supabase
                .from('person_analyses')
                .select('id, created_at')
                .eq('user_id', user.id)
                .gte('created_at', startDate.toISOString())
                .lte('created_at', endDate.toISOString())
                .eq('refunded', false);

              if (!analysesError && relatedAnalyses && relatedAnalyses.length > 0) {
                console.log(`Found ${relatedAnalyses.length} related analyses to update`);
                
                for (const analysis of relatedAnalyses) {
                  const { error: updateAnalysisError } = await supabase
                    .from('person_analyses')
                    .update({
                      refunded: true,
                      refunded_at: new Date(latestRefund.created * 1000).toISOString(),
                      refund_reason: `Stripe refund: ${latestRefund.reason || 'Customer requested refund'}`,
                    })
                    .eq('id', analysis.id)
                    .eq('user_id', user.id);

                  if (updateAnalysisError) {
                    console.error(`Error updating analysis ${analysis.id}:`, updateAnalysisError);
                    errorCount++;
                  } else {
                    console.log(`Updated analysis ${analysis.id} refund status`);
                  }
                }
              }
            }
          }
        }
      } catch (stripeError) {
        console.error(`Stripe API error for payment ${order.payment_intent_id}:`, stripeError);
        errorCount++;
      }
    }

    console.log(`Refund sync completed. Updated: ${updatedCount}, Errors: ${errorCount}`);

    return new Response(JSON.stringify({
      success: true,
      message: `Refund sync completed`,
      updated_count: updatedCount,
      error_count: errorCount,
      total_checked: orders.length,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Refund sync error:', error);
    
    return new Response(JSON.stringify({ 
      error: error.message || 'Failed to sync refund status',
      details: error.type || 'unknown_error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});