/*
  # Update stripe_orders status based on payment_status

  This migration updates the `status` column in the `stripe_orders` table to reflect
  the actual payment status, ensuring consistency across the database.

  ## Changes Made:
  1. Update orders with `payment_status = 'paid'` to have `status = 'completed'`
  2. Update orders with failed/canceled payments to have `status = 'canceled'`
  3. Keep pending payments as `status = 'pending'`

  ## Status Mapping:
  - payment_status 'paid' → status 'completed'
  - payment_status 'unpaid', 'canceled', 'failed' → status 'canceled'
  - All other cases → status 'pending'
*/

-- Update completed payments
UPDATE stripe_orders 
SET 
  status = 'completed'::stripe_order_status,
  updated_at = now()
WHERE payment_status = 'paid' 
  AND status != 'completed'::stripe_order_status;

-- Update failed/canceled payments
UPDATE stripe_orders 
SET 
  status = 'canceled'::stripe_order_status,
  updated_at = now()
WHERE payment_status IN ('unpaid', 'canceled', 'failed') 
  AND status != 'canceled'::stripe_order_status;

-- Update pending payments (if any other status exists)
UPDATE stripe_orders 
SET 
  status = 'pending'::stripe_order_status,
  updated_at = now()
WHERE payment_status NOT IN ('paid', 'unpaid', 'canceled', 'failed')
  AND status != 'pending'::stripe_order_status;

-- Add a comment to document the relationship
COMMENT ON COLUMN stripe_orders.status IS 'Order status derived from payment_status: paid->completed, unpaid/canceled/failed->canceled, others->pending';

-- Create a function to automatically sync status when payment_status changes
CREATE OR REPLACE FUNCTION sync_stripe_order_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Update status based on payment_status
  IF NEW.payment_status = 'paid' THEN
    NEW.status = 'completed'::stripe_order_status;
  ELSIF NEW.payment_status IN ('unpaid', 'canceled', 'failed') THEN
    NEW.status = 'canceled'::stripe_order_status;
  ELSE
    NEW.status = 'pending'::stripe_order_status;
  END IF;
  
  -- Update the updated_at timestamp
  NEW.updated_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically sync status when payment_status changes
DROP TRIGGER IF EXISTS sync_order_status_on_payment_status_change ON stripe_orders;
CREATE TRIGGER sync_order_status_on_payment_status_change
  BEFORE UPDATE OF payment_status ON stripe_orders
  FOR EACH ROW
  WHEN (OLD.payment_status IS DISTINCT FROM NEW.payment_status)
  EXECUTE FUNCTION sync_stripe_order_status();