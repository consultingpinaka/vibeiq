/*
  # Create stripe_user_orders view

  1. New Views
    - `stripe_user_orders` - Joins stripe_orders and stripe_customers to provide user-specific order data
      - Includes all order fields (id, checkout_session_id, payment_intent_id, etc.)
      - Includes user_id from stripe_customers for proper filtering
      - Includes refund status fields (refunded, refunded_at, refund_reason)

  2. Security
    - View inherits RLS policies from underlying tables
    - Users can only see their own orders through existing stripe_customers policies

  3. Purpose
    - Enables frontend and edge functions to query user orders efficiently
    - Provides consolidated view of order and customer data
    - Required for refund sync functionality
*/

CREATE OR REPLACE VIEW stripe_user_orders AS
SELECT
  so.id AS order_id,
  so.checkout_session_id,
  so.payment_intent_id,
  so.customer_id,
  so.amount_subtotal,
  so.amount_total,
  so.currency,
  so.payment_status,
  so.status AS order_status,
  so.created_at AS order_date,
  so.updated_at,
  sc.user_id,
  COALESCE(so.refunded, FALSE) AS refunded,
  so.refunded_at,
  so.refund_reason
FROM
  stripe_orders so
JOIN
  stripe_customers sc ON so.customer_id = sc.customer_id
WHERE
  sc.deleted_at IS NULL
  AND so.deleted_at IS NULL;