/*
  # Add refunded columns and sync with actual Stripe refund status

  1. New Columns
    - Add `refunded` boolean column to `stripe_orders` table (default false)
    - Add `refunded_at` timestamp column to `stripe_orders` table
    - Add `refund_reason` text column to `stripe_orders` table
    - Add `refunded` boolean column to `person_analyses` table (default false)
    - Add `refunded_at` timestamp column to `person_analyses` table
    - Add `refund_reason` text column to `person_analyses` table

  2. Indexes
    - Add indexes on refunded columns for better query performance

  3. Triggers
    - Create trigger to sync refund status between person_analyses and stripe_orders
    - Automatically update related records when refund status changes

  4. Data Migration
    - Initial data will be synced by calling the sync-stripe-refunds edge function
    - This ensures actual Stripe refund status is reflected in the database
*/

-- Add refunded columns to stripe_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded boolean DEFAULT false NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded_at timestamptz;
  END IF;
END $$;

DO $$
BEGIN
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
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded boolean DEFAULT false NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded_at timestamptz;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refund_reason text;
  END IF;
END $$;

-- Add comments to document the purpose of these columns
COMMENT ON COLUMN stripe_orders.refunded IS 'Indicates if this order has been refunded';
COMMENT ON COLUMN stripe_orders.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN stripe_orders.refund_reason IS 'Reason for the refund';

COMMENT ON COLUMN person_analyses.refunded IS 'Indicates if this analysis has been refunded';
COMMENT ON COLUMN person_analyses.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN person_analyses.refund_reason IS 'Reason for the refund';

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded ON stripe_orders(refunded);
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded_at ON stripe_orders(refunded_at);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded ON person_analyses(refunded);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded_at ON person_analyses(refunded_at);

-- Create function to sync refund status between tables
CREATE OR REPLACE FUNCTION sync_refund_status()
RETURNS TRIGGER AS $$
BEGIN
  -- When person_analyses refund status changes, update related stripe_orders
  IF TG_TABLE_NAME = 'person_analyses' AND OLD.refunded IS DISTINCT FROM NEW.refunded THEN
    -- Find related stripe_orders within 24 hours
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
    AND created_at BETWEEN (NEW.created_at - INTERVAL '24 hours') AND (NEW.created_at + INTERVAL '24 hours')
    AND payment_status = 'paid';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for person_analyses
DROP TRIGGER IF EXISTS sync_refund_status_trigger ON person_analyses;
CREATE TRIGGER sync_refund_status_trigger
  AFTER UPDATE OF refunded ON person_analyses
  FOR EACH ROW
  WHEN (NEW.refunded IS DISTINCT FROM OLD.refunded)
  EXECUTE FUNCTION sync_refund_status();

-- Migrate existing refund data from analysis_result JSON
UPDATE person_analyses 
SET 
  refunded = true,
  refunded_at = COALESCE(
    (analysis_result->>'refundedAt')::timestamptz,
    updated_at
  ),
  refund_reason = COALESCE(
    analysis_result->>'refundReason',
    'Migrated from analysis result'
  )
WHERE analysis_result->>'refunded' = 'true'
AND refunded = false;