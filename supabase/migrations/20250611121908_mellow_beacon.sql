/*
  # Create API responses table for storing analysis results

  1. New Tables
    - `api_responses`
      - `id` (uuid, primary key)
      - `analysis_request_id` (uuid, foreign key to analysis_requests)
      - `user_id` (uuid, foreign key to users)
      - `provider` (text - e.g., 'openai', 'anthropic')
      - `model` (text - e.g., 'gpt-4', 'claude-3')
      - `prompt_tokens` (integer, optional)
      - `completion_tokens` (integer, optional)
      - `total_tokens` (integer, optional)
      - `response_data` (jsonb for the full API response)
      - `analysis_result` (jsonb for parsed analysis results)
      - `status` (text with check constraint)
      - `error_message` (text, optional)
      - `created_at` (timestamp with timezone)

  2. Security
    - Enable RLS on `api_responses` table
    - Add policies for users to read their own API responses
*/

CREATE TABLE IF NOT EXISTS api_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_request_id uuid NOT NULL REFERENCES analysis_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'openai',
  model text NOT NULL DEFAULT 'gpt-4o-mini',
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  response_data jsonb DEFAULT '{}',
  analysis_result jsonb DEFAULT '{}',
  status text CHECK (status IN ('success', 'error', 'partial')) DEFAULT 'success',
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE api_responses ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can read own API responses"
  ON api_responses
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own API responses"
  ON api_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_api_responses_analysis_request_id ON api_responses(analysis_request_id);
CREATE INDEX IF NOT EXISTS idx_api_responses_user_id ON api_responses(user_id);
CREATE INDEX IF NOT EXISTS idx_api_responses_status ON api_responses(status);
CREATE INDEX IF NOT EXISTS idx_api_responses_provider ON api_responses(provider);