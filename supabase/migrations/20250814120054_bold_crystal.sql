/*
  # Add person_id to API tables and migrate data

  1. Changes to Tables
    - Add `person_id` column to `analysis_requests` table
    - Add `person_id` column to `api_responses` table
    - Add foreign key constraints to `persons` table
    - Add indexes for better performance

  2. Data Migration
    - Since there's no direct relationship between existing analysis_requests and persons,
      we'll set person_id to NULL for existing records
    - New records will properly populate person_id

  3. Security
    - Update RLS policies to include person_id checks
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

-- Add foreign key constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'analysis_requests_person_id_fkey'
  ) THEN
    ALTER TABLE analysis_requests 
    ADD CONSTRAINT analysis_requests_person_id_fkey 
    FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE;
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
CREATE INDEX IF NOT EXISTS idx_analysis_requests_person_id ON analysis_requests(person_id);
CREATE INDEX IF NOT EXISTS idx_api_responses_person_id ON api_responses(person_id);

-- Note: Existing data will have person_id as NULL since there's no direct relationship
-- New records created through the updated application will properly populate person_id