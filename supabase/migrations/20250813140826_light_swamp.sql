/*
  # Fix users table RLS policy for signup

  1. Security Changes
    - Drop existing restrictive INSERT policy on users table
    - Create new INSERT policy that allows both anonymous and authenticated users to insert
    - This enables user profile creation during the signup process
    - Policy ensures users can only insert records with their own auth.uid()

  2. Notes
    - Anonymous users need INSERT permission during signup before they become authenticated
    - The policy still enforces that id must match auth.uid() for security
*/

-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Allow user creation during signup" ON users;

-- Create a new INSERT policy that allows profile creation during signup
CREATE POLICY "Enable user profile creation during signup"
  ON users
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (auth.uid() = id);