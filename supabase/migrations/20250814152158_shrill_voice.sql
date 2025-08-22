/*
  # Add analysis_request_id to person_analyses table

  1. Changes
    - Add analysis_request_id column to person_analyses table
    - Add foreign key constraint to analysis_requests table
    - Add index for better query performance

  2. Security
    - Maintains existing RLS policies
    - Foreign key ensures data integrity
*/

-- Add analysis_request_id column to person_analyses table
ALTER TABLE person_analyses 
ADD COLUMN IF NOT EXISTS analysis_request_id uuid REFERENCES analysis_requests(id) ON DELETE CASCADE;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_person_analyses_analysis_request_id 
ON person_analyses(analysis_request_id);