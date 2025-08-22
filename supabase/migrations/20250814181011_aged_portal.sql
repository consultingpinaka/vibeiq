/*
  # Add refunded columns and sync refund status

  1. Schema Changes
    - Add `refunded` boolean column to `stripe_orders` table (default false)
    - Add `refunded` boolean column to `person_analyses` table (default false)
    - Add `refunded_at` timestamp column to both tables for audit trail
    - Add `refund_reason` text column to both tables for tracking refund reasons

  2. Data Migration
    - Update `stripe_orders` based on actual Stripe refund data from analysis_result
    - Update `person_analyses` based on refund information stored in analysis_result
    - Sync refund status between related records

  3. Triggers
    - Create trigger to automatically sync refund status between tables
    - Ensure consistency when refund status changes

  4. Indexes
    - Add indexes for better query performance on refunded columns
*/

-- Add refunded column to stripe_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Add refunded_at column to stripe_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded_at timestamptz;
  END IF;
END $$;

-- Add refund_reason column to stripe_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refund_reason text;
  END IF;
END $$;

-- Add refunded column to person_analyses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded boolean DEFAULT false NOT NULL;
  END IF;
END $$;

-- Add refunded_at column to person_analyses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded_at timestamptz;
  END IF;
END $$;

-- Add refund_reason column to person_analyses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refund_reason text;
  END IF;
END $$;

-- Update person_analyses refund status based on analysis_result data
UPDATE person_analyses 
SET 
  refunded = true,
  refunded_at = COALESCE(
    (analysis_result->>'refundedAt')::timestamptz,
    updated_at
  ),
  refund_reason = analysis_result->>'refundReason',
  updated_at = now()
WHERE 
  analysis_result->>'refunded' = 'true'
  AND refunded = false;

-- Update stripe_orders refund status based on related person_analyses
UPDATE stripe_orders 
SET 
  refunded = true,
  refunded_at = pa.refunded_at,
  refund_reason = pa.refund_reason,
  updated_at = now()
FROM person_analyses pa
JOIN analysis_requests ar ON pa.analysis_request_id = ar.id
JOIN stripe_customers sc ON sc.user_id = ar.user_id
WHERE 
  stripe_orders.customer_id = sc.customer_id
  AND pa.refunded = true
  AND stripe_orders.refunded = false
  AND stripe_orders.created_at BETWEEN (pa.created_at - interval '24 hours') AND (pa.created_at + interval '24 hours')
  AND stripe_orders.deleted_at IS NULL
  AND sc.deleted_at IS NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded ON stripe_orders(refunded);
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded_at ON stripe_orders(refunded_at);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded ON person_analyses(refunded);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded_at ON person_analyses(refunded_at);

-- Create function to sync refund status between tables
CREATE OR REPLACE FUNCTION sync_refund_status()
RETURNS TRIGGER AS $$
BEGIN
  -- If person_analyses refund status changed to true, update related stripe_orders
  IF NEW.refunded = true AND (OLD.refunded IS NULL OR OLD.refunded = false) THEN
    UPDATE stripe_orders 
    SET 
      refunded = true,
      refunded_at = NEW.refunded_at,
      refund_reason = NEW.refund_reason,
      updated_at = now()
    FROM analysis_requests ar
    JOIN stripe_customers sc ON sc.user_id = ar.user_id
    WHERE 
      ar.id = NEW.analysis_request_id
      AND stripe_orders.customer_id = sc.customer_id
      AND stripe_orders.refunded = false
      AND stripe_orders.created_at BETWEEN (NEW.created_at - interval '24 hours') AND (NEW.created_at + interval '24 hours')
      AND stripe_orders.deleted_at IS NULL
      AND sc.deleted_at IS NULL;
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

-- Update RLS policies to include new columns
-- Note: Existing policies should automatically cover new columns, but we'll ensure they're accessible

-- Add comment for documentation
COMMENT ON COLUMN stripe_orders.refunded IS 'Indicates if this order has been refunded';
COMMENT ON COLUMN stripe_orders.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN stripe_orders.refund_reason IS 'Reason for the refund';
COMMENT ON COLUMN person_analyses.refunded IS 'Indicates if this analysis has been refunded';
COMMENT ON COLUMN person_analyses.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN person_analyses.refund_reason IS 'Reason for the refund';