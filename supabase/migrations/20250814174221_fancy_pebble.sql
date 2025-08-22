/*
  # Migrate Stripe Order Status to API Responses

  1. Schema Changes
    - Add `stripe_order_status` column to `api_responses` table
    - Column uses the existing `stripe_order_status` enum type
    - Default value is 'pending'

  2. Data Migration
    - Migrate order status data from `stripe_orders` to `api_responses`
    - Match records based on customer_id and creation date proximity
    - Update existing `api_responses` records with corresponding order status

  3. Indexes
    - Add index on `stripe_order_status` column for better query performance

  This migration enables tracking of payment/order status directly within the analysis workflow.
*/

-- Add stripe_order_status column to api_responses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'stripe_order_status'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN stripe_order_status stripe_order_status DEFAULT 'pending';
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_api_responses_stripe_order_status 
ON api_responses(stripe_order_status);

-- Migrate order status data from stripe_orders to api_responses
-- This matches orders to API responses based on customer relationship and date proximity
UPDATE api_responses 
SET stripe_order_status = so.status
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE api_responses.user_id = sc.user_id
  AND api_responses.stripe_order_status = 'pending'
  AND so.created_at >= (api_responses.created_at - INTERVAL '24 hours')
  AND so.created_at <= (api_responses.created_at + INTERVAL '24 hours')
  AND so.deleted_at IS NULL
  AND sc.deleted_at IS NULL;