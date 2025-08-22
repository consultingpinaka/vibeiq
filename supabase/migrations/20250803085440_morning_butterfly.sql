/*
  # Add user onboarding fields

  1. New Columns
    - `date_of_birth` (date)
    - `sex` (text with check constraint)
    - `current_job` (text)
    - `location` (text)
    - `native_country` (text)
    - `hobbies` (text)
    - `more_about_you` (text)
    - `onboarding_completed` (boolean)

  2. Changes
    - Update existing constraints
    - Add new check constraints for sex field
    - Set default values for new fields

  3. Security
    - Existing RLS policies will apply to new columns
*/

-- Add new columns to users table
DO $$
BEGIN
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

  -- Add onboarding_completed column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'onboarding_completed'
  ) THEN
    ALTER TABLE users ADD COLUMN onboarding_completed boolean DEFAULT false;
  END IF;
END $$;

-- Add check constraint for sex field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'users_sex_check'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_sex_check 
    CHECK (sex = ANY (ARRAY['male'::text, 'female'::text, 'other'::text]));
  END IF;
END $$;