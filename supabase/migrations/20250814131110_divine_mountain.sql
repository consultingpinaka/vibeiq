/*
  # Add documents table for storing uploaded files

  1. New Tables
    - `documents`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `analysis_request_id` (uuid, foreign key to analysis_requests)
      - `person_id` (uuid, foreign key to persons)
      - `file_name` (text)
      - `file_size` (integer)
      - `mime_type` (text)
      - `content` (text) - for storing text file content
      - `file_url` (text) - for storing file URLs if needed
      - `metadata` (jsonb) - for additional file information
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on `documents` table
    - Add policies for authenticated users to manage their own documents

  3. Indexes
    - Add indexes for efficient querying by user_id, analysis_request_id, and person_id
*/

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  analysis_request_id uuid REFERENCES analysis_requests(id) ON DELETE CASCADE,
  person_id uuid REFERENCES persons(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_size integer,
  mime_type text,
  content text,
  file_url text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own documents"
  ON documents
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own documents"
  ON documents
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own documents"
  ON documents
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own documents"
  ON documents
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Add indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_analysis_request_id ON documents(analysis_request_id);
CREATE INDEX IF NOT EXISTS idx_documents_person_id ON documents(person_id);
CREATE INDEX IF NOT EXISTS idx_documents_created_at ON documents(created_at);