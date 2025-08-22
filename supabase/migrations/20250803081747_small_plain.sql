/*
  # Fix users table INSERT policy

  1. Security Changes
    - Update the INSERT policy for users table to properly allow authenticated users to insert their own data
    - The policy was preventing new user registration due to incorrect RLS configuration

  2. Changes Made
    - Modified the INSERT policy to use auth.uid() instead of uid() for consistency
    - Ensured the policy allows users to insert data where the user ID matches their authentication ID
*/

-- Drop the existing INSERT policy
DROP POLICY IF EXISTS "Users can insert own data" ON users;

-- Create a new INSERT policy that properly allows authenticated users to insert their own data
CREATE POLICY "Users can insert own data"
  ON users
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);