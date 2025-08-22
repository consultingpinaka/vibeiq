/*
  # Link and update stripe_order_status in analysis_requests

  1. Updates
    - Links `analysis_requests.stripe_order_status` with `stripe_orders.status`
    - Updates refunded transactions to show 'canceled' status
    - Ensures proper status synchronization between tables

  2. Matching Logic
    - Matches by user_id through stripe_customers table
    - Uses date proximity (within 24 hours) to link orders to analysis requests
    - Only processes active customer records (not deleted)

  3. Status Updates
    - Updates analysis_requests.stripe_order_status to match stripe_orders.status
    - Specifically handles 'canceled' status for refunded transactions
    - Updates timestamp for tracking changes
*/

-- Update analysis_requests.stripe_order_status based on stripe_orders.status
-- This links the order status directly to analysis requests for better tracking

UPDATE analysis_requests 
SET 
  stripe_order_status = so.status::stripe_order_status,
  updated_at = now()
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE analysis_requests.user_id = sc.user_id
  AND sc.deleted_at IS NULL
  AND so.deleted_at IS NULL
  -- Match orders within 24 hours of analysis request creation
  AND so.created_at >= (analysis_requests.created_at - INTERVAL '24 hours')
  AND so.created_at <= (analysis_requests.created_at + INTERVAL '24 hours')
  -- Only update if the status is different
  AND analysis_requests.stripe_order_status != so.status::stripe_order_status;

-- Specifically update analysis requests that have refunded API responses
-- This ensures refunded analyses are properly marked as canceled

UPDATE analysis_requests 
SET 
  stripe_order_status = 'canceled'::stripe_order_status,
  updated_at = now()
WHERE id IN (
  SELECT DISTINCT ar.id
  FROM analysis_requests ar
  JOIN api_responses apr ON ar.id = apr.analysis_request_id
  WHERE apr.analysis_result->>'refunded' = 'true'
    AND ar.stripe_order_status != 'canceled'::stripe_order_status
);

-- Also update analysis requests that have refunded person analyses
-- This covers cases where refund info is stored in person_analyses

UPDATE analysis_requests 
SET 
  stripe_order_status = 'canceled'::stripe_order_status,
  updated_at = now()
WHERE id IN (
  SELECT DISTINCT ar.id
  FROM analysis_requests ar
  JOIN person_analyses pa ON ar.id = pa.analysis_request_id
  WHERE pa.analysis_result->>'refunded' = 'true'
    AND ar.stripe_order_status != 'canceled'::stripe_order_status
);

-- Create a function to automatically sync stripe_order_status when stripe_orders.status changes
-- This ensures future status changes are automatically reflected

CREATE OR REPLACE FUNCTION sync_analysis_request_order_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Update analysis_requests when stripe_orders.status changes
  UPDATE analysis_requests 
  SET 
    stripe_order_status = NEW.status::stripe_order_status,
    updated_at = now()
  FROM stripe_customers sc
  WHERE analysis_requests.user_id = sc.user_id
    AND sc.customer_id = NEW.customer_id
    AND sc.deleted_at IS NULL
    -- Match orders within 24 hours of analysis request creation
    AND NEW.created_at >= (analysis_requests.created_at - INTERVAL '24 hours')
    AND NEW.created_at <= (analysis_requests.created_at + INTERVAL '24 hours')
    -- Only update if the status actually changed
    AND analysis_requests.stripe_order_status != NEW.status::stripe_order_status;
    
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically sync status changes
DROP TRIGGER IF EXISTS sync_order_status_to_analysis_requests ON stripe_orders;
CREATE TRIGGER sync_order_status_to_analysis_requests
  AFTER UPDATE OF status ON stripe_orders
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION sync_analysis_request_order_status();