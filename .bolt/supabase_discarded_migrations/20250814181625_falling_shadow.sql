/*
  # Add refunded columns and sync with actual Stripe refund data

  1. New Columns
    - Add `refunded`, `refunded_at`, `refund_reason` to `stripe_orders`
    - Add `refunded`, `refunded_at`, `refund_reason` to `person_analyses`
  
  2. Indexes
    - Add indexes for efficient refund queries
  
  3. Trigger Functions
    - Create function to sync refund status between tables
    - Add trigger to automatically sync when refund status changes
  
  4. Initial Data Sync
    - Call existing sync-stripe-refunds function to populate actual Stripe data
*/

-- Add refunded columns to stripe_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded boolean NOT NULL DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'stripe_orders' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE stripe_orders ADD COLUMN refunded_at timestamptz;
  END IF;
  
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
    ALTER TABLE person_analyses ADD COLUMN refunded boolean NOT NULL DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refunded_at'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refunded_at timestamptz;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'person_analyses' AND column_name = 'refund_reason'
  ) THEN
    ALTER TABLE person_analyses ADD COLUMN refund_reason text;
  END IF;
END $$;

-- Add comments for documentation
COMMENT ON COLUMN stripe_orders.refunded IS 'Indicates if this order has been refunded';
COMMENT ON COLUMN stripe_orders.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN stripe_orders.refund_reason IS 'Reason for the refund';

COMMENT ON COLUMN person_analyses.refunded IS 'Indicates if this analysis has been refunded';
COMMENT ON COLUMN person_analyses.refunded_at IS 'Timestamp when the refund was processed';
COMMENT ON COLUMN person_analyses.refund_reason IS 'Reason for the refund';

-- Create indexes for efficient refund queries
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
    -- Find related stripe_orders within 24 hours of the analysis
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
    
  -- When stripe_orders refund status changes, update related person_analyses  
  ELSIF TG_TABLE_NAME = 'stripe_orders' THEN
    -- Find related person_analyses within 24 hours of the order
    UPDATE person_analyses 
    SET 
      refunded = NEW.refunded,
      refunded_at = NEW.refunded_at,
      refund_reason = NEW.refund_reason,
      updated_at = now()
    WHERE user_id IN (
      SELECT sc.user_id 
      FROM stripe_customers sc 
      WHERE sc.customer_id = NEW.customer_id 
      AND sc.deleted_at IS NULL
    )
    AND created_at BETWEEN (NEW.created_at - INTERVAL '24 hours') AND (NEW.created_at + INTERVAL '24 hours');
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers to automatically sync refund status
DROP TRIGGER IF EXISTS sync_refund_status_trigger ON person_analyses;
CREATE TRIGGER sync_refund_status_trigger
  AFTER UPDATE OF refunded ON person_analyses
  FOR EACH ROW
  WHEN (NEW.refunded IS DISTINCT FROM OLD.refunded)
  EXECUTE FUNCTION sync_refund_status();

DROP TRIGGER IF EXISTS sync_refund_status_from_orders_trigger ON stripe_orders;
CREATE TRIGGER sync_refund_status_from_orders_trigger
  AFTER UPDATE OF refunded ON stripe_orders
  FOR EACH ROW
  WHEN (NEW.refunded IS DISTINCT FROM OLD.refunded)
  EXECUTE FUNCTION sync_refund_status();

-- Call the existing sync-stripe-refunds function to populate actual Stripe refund data
-- This will query Stripe API and update the refunded columns with real data
SELECT extensions.http_post(
  url := current_setting('app.supabase_url') || '/functions/v1/sync-stripe-refunds',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
  ),
  body := jsonb_build_object(
    'sync_type', 'migration_initial_sync'
  )
);