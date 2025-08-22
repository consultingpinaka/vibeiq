/*
  # Fix users table RLS policy for signup

  1. Security Updates
    - Update INSERT policy to allow anon role during signup
    - Ensure authenticated users can insert their own data
    - Maintain existing SELECT and UPDATE policies

  2. Changes
    - Modified INSERT policy to work with both anon and authenticated roles
    - Added proper check for user ID matching during insert
*/

-- Drop existing INSERT policy if it exists
DROP POLICY IF EXISTS "Users can insert own data" ON users;

-- Create new INSERT policy that allows both anon (during signup) and authenticated users
CREATE POLICY "Users can insert own data"
  ON users
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    -- Allow anon role to insert during signup process
    (auth.role() = 'anon' AND auth.uid() = id) OR
    -- Allow authenticated users to insert their own data
    (auth.role() = 'authenticated' AND auth.uid() = id)
  );