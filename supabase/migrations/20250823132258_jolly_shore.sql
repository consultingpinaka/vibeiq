/*
  # Add contact_number column to users table

  1. Schema Changes
    - Add `contact_number` column to `users` table
      - `contact_number` (text, nullable) - stores phone numbers in international format
    
  2. Security
    - No RLS changes needed as users table already has proper policies
    
  3. Notes
    - Phone numbers should be stored in international format (e.g., +1234567890)
    - Column is nullable to support existing users who signed up with email only
    - Existing authentication flow remains unchanged
*/

-- Add contact_number column to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'contact_number'
  ) THEN
    ALTER TABLE users ADD COLUMN contact_number text;
  END IF;
END $$;

-- Add index for contact_number for efficient lookups
CREATE INDEX IF NOT EXISTS idx_users_contact_number ON users(contact_number);

-- Add comment to the column
COMMENT ON COLUMN users.contact_number IS 'Phone number in international format (e.g., +1234567890)';