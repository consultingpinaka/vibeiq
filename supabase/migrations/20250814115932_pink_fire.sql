/*
  # Add person_id to API tables and migrate data

  1. Schema Changes
    - Add `person_id` column to `analysis_requests` table
    - Add `person_id` column to `api_responses` table
    - Add foreign key constraints to `persons` table
    - Add indexes for better query performance

  2. Data Migration
    - Migrate existing data by linking through `person_analyses` table
    - Update all existing records to have proper person_id references

  3. Security
    - Update RLS policies to include person_id checks
    - Ensure data integrity with foreign key constraints
*/

-- Add person_id column to analysis_requests table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'analysis_requests' AND column_name = 'person_id'
  ) THEN
    ALTER TABLE analysis_requests ADD COLUMN person_id uuid;
  END IF;
END $$;

-- Add person_id column to api_responses table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'api_responses' AND column_name = 'person_id'
  ) THEN
    ALTER TABLE api_responses ADD COLUMN person_id uuid;
  END IF;
END $$;

-- Migrate existing data for analysis_requests
-- Link analysis_requests to persons through person_analyses
UPDATE analysis_requests 
SET person_id = pa.person_id
FROM person_analyses pa
WHERE analysis_requests.id = pa.analysis_request_id
AND analysis_requests.person_id IS NULL;

-- Migrate existing data for api_responses
-- Link api_responses to persons through analysis_requests and person_analyses
UPDATE api_responses 
SET person_id = pa.person_id
FROM analysis_requests ar
JOIN person_analyses pa ON ar.id = pa.analysis_request_id
WHERE api_responses.analysis_request_id = ar.id
AND api_responses.person_id IS NULL;

-- Add foreign key constraints
DO $$
BEGIN
  -- Add foreign key for analysis_requests.person_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'analysis_requests_person_id_fkey'
  ) THEN
    ALTER TABLE analysis_requests 
    ADD CONSTRAINT analysis_requests_person_id_fkey 
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE;
  END IF;

  -- Add foreign key for api_responses.person_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'api_responses_person_id_fkey'
  ) THEN
    ALTER TABLE api_responses 
    ADD CONSTRAINT api_responses_person_id_fkey 
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_analysis_requests_person_id 
ON analysis_requests(person_id);

CREATE INDEX IF NOT EXISTS idx_api_responses_person_id 
ON api_responses(person_id);

-- Update RLS policies to include person_id checks
-- Drop existing policies and recreate with person_id checks

-- Analysis Requests policies
DROP POLICY IF EXISTS "Users can insert own analysis requests" ON analysis_requests;
DROP POLICY IF EXISTS "Users can read own analysis requests" ON analysis_requests;
DROP POLICY IF EXISTS "Users can update own analysis requests" ON analysis_requests;
DROP POLICY IF EXISTS "Users can delete own analysis requests" ON analysis_requests;

CREATE POLICY "Users can insert own analysis requests"
  ON analysis_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND 
    (person_id IS NULL OR person_id IN (
      SELECT id FROM persons WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "Users can read own analysis requests"
  ON analysis_requests
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() AND 
    (person_id IS NULL OR person_id IN (
      SELECT id FROM persons WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "Users can update own analysis requests"
  ON analysis_requests
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid() AND 
    (person_id IS NULL OR person_id IN (
      SELECT id FROM persons WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "Users can delete own analysis requests"
  ON analysis_requests
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- API Responses policies
DROP POLICY IF EXISTS "Users can insert own API responses" ON api_responses;
DROP POLICY IF EXISTS "Users can read own API responses" ON api_responses;

CREATE POLICY "Users can insert own API responses"
  ON api_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND 
    (person_id IS NULL OR person_id IN (
      SELECT id FROM persons WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "Users can read own API responses"
  ON api_responses
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() AND 
    (person_id IS NULL OR person_id IN (
      SELECT id FROM persons WHERE user_id = auth.uid()
    ))
  );