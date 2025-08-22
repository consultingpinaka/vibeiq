/*
  # Add refunded columns and sync with actual Stripe refund status

  1. New Columns
    - `stripe_orders` table:
      - `refunded` (boolean, default false) - Indicates if order has been refunded
      - `refunded_at` (timestamp) - When the refund was processed
      - `refund_reason` (text) - Reason for the refund
    - `person_analyses` table:
      - `refunded` (boolean, default false) - Indicates if analysis has been refunded
      - `refunded_at` (timestamp) - When the refund was processed  
      - `refund_reason` (text) - Reason for the refund

  2. Indexes
    - Performance indexes on refunded columns for both tables
    - Indexes on refunded_at for audit queries

  3. Trigger Function
    - Automatically syncs refund status between stripe_orders and person_analyses
    - Maintains data consistency when refund status changes

  Note: This migration adds the structure but does not populate refund data.
  Actual Stripe refund status should be synced via the Stripe webhook or API calls.
*/

-- Add refunded columns to stripe_orders table
DO $$
BEGIN
  -- Add refunded column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded boolean DEFAULT false NOT NULL;
  END IF;

  -- Add refunded_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded_at timestamptz;
  END IF;

  -- Add refund_reason column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'stripe_orders' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refund_reason text;
  END IF;
END $$;

-- Add refunded columns to person_analyses table
DO $$
BEGIN
  -- Add refunded column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'person_analyses' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded boolean DEFAULT false NOT NULL;
    COMMENT ON COLUMN person_analyses.refunded IS 'Indicates if this analysis has been refunded';
  END IF;

  -- Add refunded_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'person_analyses' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded_at timestamptz;
    COMMENT ON COLUMN person_analyses.refunded_at IS 'Timestamp when the refund was processed';
  END IF;

  -- Add refund_reason column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'person_analyses' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refund_reason text;
    COMMENT ON COLUMN person_analyses.refund_reason IS 'Reason for the refund';
  END IF;
END $$;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded ON stripe_orders(refunded);
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded_at ON stripe_orders(refunded_at);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded ON person_analyses(refunded);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded_at ON person_analyses(refunded_at);

-- Create function to sync refund status between tables
CREATE OR REPLACE FUNCTION sync_refund_status()
RETURNS TRIGGER AS $$
BEGIN
  -- When person_analyses refund status changes, update related stripe_orders
  IF TG_TABLE_NAME = 'person_analyses' THEN
    -- Find related stripe orders within 24 hours of the analysis
    UPDATE stripe_orders 
    SET 
      refunded = NEW.refunded,
      refunded_at = NEW.refunded_at,
      refund_reason = NEW.refund_reason,
      updated_at = now()
    WHERE customer_id IN (
      SELECT sc.customer_id 
      FROM stripe_customers sc 
      WHERE sc.user_id = NEW.user_id 
      AND sc.deleted_at IS NULL
    )
    AND ABS(EXTRACT(EPOCH FROM (order_date - NEW.created_at))) <= 86400 -- Within 24 hours
    AND deleted_at IS NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically sync refund status
DROP TRIGGER IF EXISTS sync_refund_status_trigger ON person_analyses;
CREATE TRIGGER sync_refund_status_trigger
  AFTER UPDATE OF refunded ON person_analyses
  FOR EACH ROW
  WHEN (NEW.refunded IS DISTINCT FROM OLD.refunded)
  EXECUTE FUNCTION sync_refund_status();

-- Note: To populate actual refund data from Stripe, you would need to:
-- 1. Query Stripe API for refunds using stripe.refunds.list()
-- 2. Match refunds to payment_intent_ids in stripe_orders
-- 3. Update the refunded columns accordingly
-- This should be done via application code or a separate data sync process