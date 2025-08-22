/*
  # Add stripe_order_status to api_responses table

  1. Schema Changes
    - Add `stripe_order_status` column to `api_responses` table
    - Set default value to 'pending'
    - Add index for better query performance

  2. Data Migration
    - Migrate order status from `stripe_orders` to `api_responses`
    - Match records by user and date proximity
    - Set status based on actual Stripe order status (completed/canceled)
    - Only update records that don't already have an order status

  3. Important Notes
    - Uses existing stripe_order_status enum type
    - Preserves existing data integrity
    - Only migrates active, non-deleted records
*/

-- Add stripe_order_status column to api_responses if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'stripe_order_status'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN stripe_order_status stripe_order_status DEFAULT 'pending'::stripe_order_status;
  END IF;
END $$;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_api_responses_stripe_order_status 
ON api_responses(stripe_order_status);

-- Migrate existing order status data from stripe_orders to api_responses
-- This matches based on user relationship and date proximity
UPDATE api_responses 
SET stripe_order_status = CASE 
  WHEN so.status = 'completed' THEN 'completed'::stripe_order_status
  WHEN so.status = 'canceled' THEN 'canceled'::stripe_order_status
  ELSE 'pending'::stripe_order_status
END
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE api_responses.user_id = sc.user_id
  AND api_responses.stripe_order_status = 'pending'::stripe_order_status
  AND sc.deleted_at IS NULL
  AND so.deleted_at IS NULL
  AND ABS(EXTRACT(EPOCH FROM (api_responses.created_at - so.created_at))) <= 86400; -- Within 24 hours

-- Update any remaining records that have successful analysis but no order status
UPDATE api_responses 
SET stripe_order_status = 'completed'::stripe_order_status
WHERE status = 'success' 
  AND stripe_order_status = 'pending'::stripe_order_status;