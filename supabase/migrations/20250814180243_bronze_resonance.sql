/*
  # Add stripe_order_status to api_responses table

  1. Schema Changes
    - Add `stripe_order_status` column to `api_responses` table
    - Set default value to 'pending'
    - Add index for better query performance

  2. Data Migration
    - Migrate order status from `stripe_orders` based on payment_status
    - Map payment_status to stripe_order_status:
      - 'paid' → 'completed'
      - 'unpaid', 'canceled', 'failed' → 'canceled'
      - Default → 'pending'
    - Match records by user and date proximity (within 24 hours)

  3. Status Mapping Logic
    - payment_status = 'paid' → stripe_order_status = 'completed'
    - payment_status IN ('unpaid', 'canceled', 'failed') → stripe_order_status = 'canceled'
    - All other cases → stripe_order_status = 'pending'
*/

-- Add stripe_order_status column to api_responses if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'stripe_order_status'
  ) THEN
    ALTER TABLE api_responses 
    ADD COLUMN stripe_order_status stripe_order_status DEFAULT 'pending'::stripe_order_status;
  END IF;
END $$;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_api_responses_stripe_order_status 
ON api_responses(stripe_order_status);

-- Migrate existing data based on payment_status from stripe_orders
UPDATE api_responses 
SET stripe_order_status = CASE 
  WHEN so.payment_status = 'paid' THEN 'completed'::stripe_order_status
  WHEN so.payment_status IN ('unpaid', 'canceled', 'failed') THEN 'canceled'::stripe_order_status
  ELSE 'pending'::stripe_order_status
END
FROM stripe_orders so
JOIN stripe_customers sc ON so.customer_id = sc.customer_id
WHERE api_responses.user_id = sc.user_id
  AND sc.deleted_at IS NULL
  AND api_responses.stripe_order_status = 'pending'::stripe_order_status
  AND ABS(EXTRACT(EPOCH FROM (api_responses.created_at - so.created_at))) <= 86400; -- Within 24 hours

-- Update any successful API responses that don't have a matching order to 'completed'
-- This handles cases where the order might not be found but the analysis was successful
UPDATE api_responses 
SET stripe_order_status = 'completed'::stripe_order_status
WHERE status = 'success' 
  AND stripe_order_status = 'pending'::stripe_order_status;