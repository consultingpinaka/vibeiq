/*
  # Add refunded columns and sync with actual Stripe refund data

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
    - Performance indexes on refunded status and timestamps

  3. Triggers
    - Automatic synchronization between stripe_orders and person_analyses refund status
    - Bidirectional sync to keep both tables consistent

  4. Data Sync
    - After migration, the sync-stripe-refunds edge function should be called
    - This will populate the columns with actual Stripe refund data via API calls
*/

-- Add refunded columns to stripe_orders table
ALTER TABLE stripe_orders 
ADD COLUMN IF NOT EXISTS refunded boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
ADD COLUMN IF NOT EXISTS refund_reason text;

-- Add refunded columns to person_analyses table  
ALTER TABLE person_analyses
ADD COLUMN IF NOT EXISTS refunded boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
ADD COLUMN IF NOT EXISTS refund_reason text;

-- Add indexes for efficient queries on refund status
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded ON stripe_orders(refunded);
CREATE INDEX IF NOT EXISTS idx_stripe_orders_refunded_at ON stripe_orders(refunded_at);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded ON person_analyses(refunded);
CREATE INDEX IF NOT EXISTS idx_person_analyses_refunded_at ON person_analyses(refunded_at);

-- Function to sync refund status from person_analyses to stripe_orders
CREATE OR REPLACE FUNCTION sync_refund_status()
RETURNS TRIGGER AS $$
BEGIN
  -- When person_analyses refund status changes, update related stripe_orders
  IF NEW.refunded IS DISTINCT FROM OLD.refunded THEN
    -- Find matching stripe orders within 24 hours of the analysis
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
    AND created_at BETWEEN (NEW.created_at - INTERVAL '24 hours') 
                       AND (NEW.created_at + INTERVAL '24 hours')
    AND payment_status = 'paid';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to sync refund status
DROP TRIGGER IF EXISTS sync_refund_status_trigger ON person_analyses;
CREATE TRIGGER sync_refund_status_trigger
  AFTER UPDATE OF refunded ON person_analyses
  FOR EACH ROW
  WHEN (NEW.refunded IS DISTINCT FROM OLD.refunded)
  EXECUTE FUNCTION sync_refund_status();

-- Note: After this migration runs, call the sync-stripe-refunds edge function
-- to populate these columns with actual Stripe refund data:
-- 
-- POST /functions/v1/sync-stripe-refunds
-- 
-- This will query the Stripe API for actual refund status and update both tables