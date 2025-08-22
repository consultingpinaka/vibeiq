/*
  # Add missing user profile columns

  1. New Columns
    - `current_job` (text) - User's current job/occupation
    - `location` (text) - User's current location
    - `native_country` (text) - User's country of origin
    - `hobbies` (text) - User's hobbies and interests
    - `more_about_you` (text) - Additional user information
    - `date_of_birth` (date) - User's date of birth
    - `sex` (text) - User's gender with check constraint
    - `onboarding_completed` (boolean) - Whether user completed onboarding

  2. Security
    - All columns allow null values for flexibility
    - Existing RLS policies will apply to new columns
    - Added check constraint for sex column

  3. Changes
    - Added columns to support full user profile functionality
    - Maintains backward compatibility with existing data
*/

-- Add missing profile columns to users table
DO $$
BEGIN
  -- Add current_job column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'current_job'
  ) THEN
    ALTER TABLE users ADD COLUMN current_job text;
  END IF;

  -- Add location column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'location'
  ) THEN
    ALTER TABLE users ADD COLUMN location text;
  END IF;

  -- Add native_country column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'native_country'
  ) THEN
    ALTER TABLE users ADD COLUMN native_country text;
  END IF;

  -- Add hobbies column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'hobbies'
  ) THEN
    ALTER TABLE users ADD COLUMN hobbies text;
  END IF;

  -- Add more_about_you column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'more_about_you'
  ) THEN
    ALTER TABLE users ADD COLUMN more_about_you text;
  END IF;

  -- Add date_of_birth column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'date_of_birth'
  ) THEN
    ALTER TABLE users ADD COLUMN date_of_birth date;
  END IF;

  -- Add sex column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'sex'
  ) THEN
    ALTER TABLE users ADD COLUMN sex text;
  END IF;

  -- Add onboarding_completed column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'onboarding_completed'
  ) THEN
    ALTER TABLE users ADD COLUMN onboarding_completed boolean DEFAULT false;
  END IF;
END $$;

-- Add check constraint for sex column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.check_constraints
    WHERE constraint_name = 'users_sex_check'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_sex_check 
    CHECK (sex IN ('male', 'female', 'other'));
  END IF;
END $$;