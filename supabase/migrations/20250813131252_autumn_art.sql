/*
  # Fix users table INSERT policy for signup

  1. Policy Changes
    - Drop existing INSERT policy that's too restrictive
    - Create new policy that allows user creation during signup process
    - Allow both anon and authenticated users to insert their own data

  2. Security
    - Maintains security by ensuring users can only insert data with their own ID
    - Supports both signup (anon) and authenticated user scenarios
*/

-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Users can insert own data" ON users;

-- Create a new policy that allows user creation during signup
CREATE POLICY "Allow user creation during signup"
  ON users
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (auth.uid() = id);