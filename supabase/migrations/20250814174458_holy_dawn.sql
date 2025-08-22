/*
  # Add stripe_order_status to analysis_requests table

  1. Schema Changes
    - Add `stripe_order_status` column to `analysis_requests` table
    - Set default value to 'pending'
    - Add index for better query performance

  2. Data Migration
    - Migrate order status data from `stripe_orders` to `analysis_requests`
    - Match records based on user relationship and date proximity
    - Update existing analysis requests with corresponding order status

  3. Security
    - No RLS changes needed (existing policies remain)
*/

-- Add stripe_order_status column to analysis_requests table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'analysis_requests' AND column_name = 'stripe_order_status'
  ) THEN
    ALTER TABLE analysis_requests 
    ADD COLUMN stripe_order_status stripe_order_status DEFAULT 'pending'::stripe_order_status;
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_analysis_requests_stripe_order_status 
ON analysis_requests(stripe_order_status);

-- Migrate order status data from stripe_orders to analysis_requests
-- Match based on user relationship and date proximity (within 24 hours)
UPDATE analysis_requests 
SET stripe_order_status = so.status
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE analysis_requests.user_id = sc.user_id
  AND sc.deleted_at IS NULL
  AND so.status IS NOT NULL
  AND ABS(EXTRACT(EPOCH FROM (analysis_requests.created_at - so.created_at))) <= 86400; -- 24 hours in seconds

-- Update analysis_requests that don't have a matching order to 'pending'
UPDATE analysis_requests 
SET stripe_order_status = 'pending'::stripe_order_status
WHERE stripe_order_status IS NULL;