/*
  # Add user_id and person_id columns to api_responses table

  1. Schema Changes
    - Add `user_id` column to `api_responses` table with foreign key to `users`
    - Add `person_id` column to `api_responses` table with foreign key to `persons`
    - Add indexes for better query performance
    - Update RLS policies to include new columns

  2. Security
    - Update existing RLS policies to work with new columns
    - Ensure users can only access their own API responses

  3. Data Migration
    - Populate new columns with data from related tables where possible
*/

-- Add user_id column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN user_id uuid;
  END IF;
END $$;

-- Add person_id column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'person_id'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN person_id uuid;
  END IF;
END $$;

-- Populate user_id from analysis_requests
UPDATE api_responses 
SET user_id = ar.user_id
FROM analysis_requests ar
WHERE api_responses.analysis_request_id = ar.id
AND api_responses.user_id IS NULL;

-- Populate person_id from person_analyses through analysis_requests
UPDATE api_responses 
SET person_id = pa.person_id
FROM analysis_requests ar
JOIN person_analyses pa ON ar.id = pa.analysis_request_id
WHERE api_responses.analysis_request_id = ar.id
AND api_responses.person_id IS NULL;

-- Add foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'api_responses_user_id_fkey'
  ) THEN
    ALTER TABLE api_responses 
    ADD CONSTRAINT api_responses_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'api_responses_person_id_fkey'
  ) THEN
    ALTER TABLE api_responses 
    ADD CONSTRAINT api_responses_person_id_fkey 
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_api_responses_person_id ON api_responses(person_id);

-- Update RLS policies to include new columns
DROP POLICY IF EXISTS "Users can insert own API responses" ON api_responses;
DROP POLICY IF EXISTS "Users can read own API responses" ON api_responses;

CREATE POLICY "Users can insert own API responses"
  ON api_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = uid());

CREATE POLICY "Users can read own API responses"
  ON api_responses
  FOR SELECT
  TO authenticated
  USING (user_id = uid());

CREATE POLICY "Users can update own API responses"
  ON api_responses
  FOR UPDATE
  TO authenticated
  USING (user_id = uid())
  WITH CHECK (user_id = uid());

CREATE POLICY "Users can delete own API responses"
  ON api_responses
  FOR DELETE
  TO authenticated
  USING (user_id = uid());