/*
  # Add stripe_order_status to api_responses table

  1. Schema Changes
    - Add `stripe_order_status` column to `api_responses` table
    - Set default value to 'pending'
    - Add index for better query performance

  2. Data Migration
    - Migrate existing order status data from stripe_orders to api_responses
    - Match records based on customer relationship and date proximity
    - Update existing api_responses with corresponding order status

  3. Benefits
    - Centralized status tracking in api_responses
    - Better refund handling and status updates
    - Improved analysis workflow tracking
*/

-- Add stripe_order_status column to api_responses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'stripe_order_status'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN stripe_order_status stripe_order_status DEFAULT 'pending'::stripe_order_status;
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_api_responses_stripe_order_status 
ON api_responses(stripe_order_status);

-- Migrate existing order status data from stripe_orders to api_responses
UPDATE api_responses 
SET stripe_order_status = so.status
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE api_responses.user_id = sc.user_id
  AND api_responses.stripe_order_status = 'pending'
  AND so.deleted_at IS NULL
  AND sc.deleted_at IS NULL
  AND ABS(EXTRACT(EPOCH FROM (api_responses.created_at - so.created_at))) < 86400; -- Within 24 hours