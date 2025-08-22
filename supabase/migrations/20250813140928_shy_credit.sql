/*
  # Fix users table RLS policy for signup

  1. Policy Updates
    - Drop existing restrictive INSERT policy
    - Create new INSERT policy that allows profile creation during signup
    - Ensure policy works for both anonymous and authenticated users during signup flow

  2. Security
    - Maintain security by requiring user ID to match auth.uid()
    - Allow both anon and authenticated roles for signup compatibility
*/

-- Drop the existing INSERT policy that might be too restrictive
DROP POLICY IF EXISTS "Enable user profile creation during signup" ON users;
DROP POLICY IF EXISTS "Users can insert own data" ON users;

-- Create a new INSERT policy that properly handles the signup flow
CREATE POLICY "Allow profile creation during signup"
  ON users
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    -- Allow if the ID matches the current auth user ID
    auth.uid() = id
  );

-- Ensure the existing SELECT and UPDATE policies are correct
DROP POLICY IF EXISTS "Users can read own data" ON users;
CREATE POLICY "Users can read own data"
  ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own data" ON users;
CREATE POLICY "Users can update own data"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);