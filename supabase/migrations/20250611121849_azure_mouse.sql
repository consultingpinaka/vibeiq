/*
  # Create analysis requests table for user queries

  1. New Tables
    - `analysis_requests`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `partner_name` (text, optional)
      - `relationship_context` (text, optional)
      - `query_details` (jsonb for flexible data storage)
      - `status` (text with check constraint)
      - `created_at` (timestamp with timezone)
      - `updated_at` (timestamp with timezone)

  2. Security
    - Enable RLS on `analysis_requests` table
    - Add policies for users to manage their own requests
*/

CREATE TABLE IF NOT EXISTS analysis_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  partner_name text,
  relationship_context text,
  query_details jsonb DEFAULT '{}',
  status text CHECK (status IN ('pending', 'processing', 'completed', 'failed')) DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE analysis_requests ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can read own analysis requests"
  ON analysis_requests
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own analysis requests"
  ON analysis_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own analysis requests"
  ON analysis_requests
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own analysis requests"
  ON analysis_requests
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create updated_at trigger
CREATE TRIGGER update_analysis_requests_updated_at
  BEFORE UPDATE ON analysis_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_analysis_requests_user_id ON analysis_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_analysis_requests_status ON analysis_requests(status);