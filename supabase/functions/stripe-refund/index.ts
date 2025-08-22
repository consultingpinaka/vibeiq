import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY');

if (!stripeSecret || !stripeSecret.startsWith('sk_')) {
  console.error('STRIPE_SECRET_KEY environment variable is not set or invalid. Expected format: sk_test_... or sk_live_...');
  throw new Error('Stripe configuration error: STRIPE_SECRET_KEY not found or invalid format');
}

const stripe = new Stripe(stripeSecret, {
  appInfo: {
    name: 'Bolt Integration - Refunds',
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

    const { customerId, paymentIntentId, amount, reason } = await req.json();

    // Validate required parameters
    if (!customerId || !paymentIntentId || !amount || !reason) {
      return new Response(JSON.stringify({ 
        error: 'Missing required parameters: customerId, paymentIntentId, amount, reason' 
      }), {
        status: 400,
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

    // Verify the customer belongs to the authenticated user
    const { data: customer, error: getCustomerError } = await supabase
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', user.id)
      .eq('customer_id', customerId)
      .is('deleted_at', null)
      .maybeSingle();

    if (getCustomerError || !customer) {
      return new Response(JSON.stringify({ error: 'Customer not found or unauthorized' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Process the refund with Stripe
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amount, // Full refund
      reason: 'requested_by_customer',
      metadata: {
        user_id: user.id,
        refund_reason: reason,
        automated: 'true',
      },
    });

    console.log(`Processed refund ${refund.id} for payment intent ${paymentIntentId}`);

    // Update the order status in our database
    const { error: updateOrderError } = await supabase
      .from('stripe_orders')
      .update({ 
        status: 'canceled',
        updated_at: new Date().toISOString(),
      })
      .eq('payment_intent_id', paymentIntentId)
      .eq('customer_id', customerId);

    if (updateOrderError) {
      console.error('Failed to update order status after refund:', updateOrderError);
      // Don't fail the refund if we can't update the database
    }

    return new Response(JSON.stringify({
      success: true,
      refund_id: refund.id,
      amount_refunded: refund.amount,
      status: refund.status,
      message: 'Refund processed successfully',
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Refund processing error:', error);
    
    return new Response(JSON.stringify({ 
      error: error.message || 'Failed to process refund',
      details: error.type || 'unknown_error'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});