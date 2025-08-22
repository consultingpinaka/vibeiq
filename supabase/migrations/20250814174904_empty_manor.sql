/*
  # Update refunded stripe orders status

  1. Updates
    - Update `stripe_orders.status` to 'canceled' for refunded transactions
    - Match refunded transactions by checking Stripe refunds API or payment intent status
    - Add updated_at timestamp for tracking

  2. Logic
    - Find orders that have been refunded but still show as 'completed'
    - Update their status to 'canceled' to reflect the refund
    - This helps maintain accurate order status tracking

  3. Notes
    - This migration handles existing refunded orders
    - Future refunds should be handled by the refund service automatically
*/

-- Update stripe_orders status to 'canceled' for orders that have been refunded
-- This is a one-time migration to fix existing refunded orders that still show as 'completed'

-- Note: Since we don't have direct access to Stripe refunds data in the database,
-- we'll update orders that are marked as refunded in the analysis_result
UPDATE stripe_orders 
SET 
  status = 'canceled',
  updated_at = now()
WHERE 
  status = 'completed'
  AND payment_intent_id IN (
    -- Find payment intents that have been refunded based on analysis results
    SELECT DISTINCT so.payment_intent_id
    FROM stripe_orders so
    JOIN stripe_customers sc ON so.customer_id = sc.customer_id
    JOIN analysis_requests ar ON ar.user_id = sc.user_id
    JOIN api_responses apr ON apr.analysis_request_id = ar.id
    WHERE 
      so.status = 'completed'
      AND sc.deleted_at IS NULL
      AND apr.analysis_result->>'refunded' = 'true'
      AND so.created_at >= (apr.created_at - INTERVAL '24 hours')
      AND so.created_at <= (apr.created_at + INTERVAL '24 hours')
  );

-- Also update based on person_analyses refund status
UPDATE stripe_orders 
SET 
  status = 'canceled',
  updated_at = now()
WHERE 
  status = 'completed'
  AND payment_intent_id IN (
    -- Find payment intents that have been refunded based on person analysis results
    SELECT DISTINCT so.payment_intent_id
    FROM stripe_orders so
    JOIN stripe_customers sc ON so.customer_id = sc.customer_id
    JOIN person_analyses pa ON pa.user_id = sc.user_id
    WHERE 
      so.status = 'completed'
      AND sc.deleted_at IS NULL
      AND pa.analysis_result->>'refunded' = 'true'
      AND so.created_at >= (pa.created_at - INTERVAL '24 hours')
      AND so.created_at <= (pa.created_at + INTERVAL '24 hours')
  );

-- Update analysis_requests stripe_order_status for refunded analyses
UPDATE analysis_requests 
SET 
  stripe_order_status = 'canceled',
  updated_at = now()
WHERE 
  stripe_order_status = 'completed'
  AND id IN (
    -- Find analysis requests that have been refunded
    SELECT ar.id
    FROM analysis_requests ar
    JOIN api_responses apr ON apr.analysis_request_id = ar.id
    WHERE apr.analysis_result->>'refunded' = 'true'
  );

-- Also update from person_analyses
UPDATE analysis_requests 
SET 
  stripe_order_status = 'canceled',
  updated_at = now()
WHERE 
  stripe_order_status = 'completed'
  AND person_id IN (
    -- Find analysis requests that have been refunded via person_analyses
    SELECT pa.person_id
    FROM person_analyses pa
    WHERE pa.analysis_result->>'refunded' = 'true'
  );