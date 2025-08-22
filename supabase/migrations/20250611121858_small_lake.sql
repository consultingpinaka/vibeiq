/*
  # Create messages and screenshots table

  1. New Tables
    - `messages_screenshots`
      - `id` (uuid, primary key)
      - `analysis_request_id` (uuid, foreign key to analysis_requests)
      - `user_id` (uuid, foreign key to users)
      - `type` (text with check constraint - 'message' or 'screenshot')
      - `content` (text for messages, null for screenshots)
      - `file_url` (text for screenshot URLs, null for messages)
      - `file_name` (text, optional)
      - `file_size` (integer, optional)
      - `metadata` (jsonb for additional data)
      - `created_at` (timestamp with timezone)

  2. Security
    - Enable RLS on `messages_screenshots` table
    - Add policies for users to manage their own data
*/

CREATE TABLE IF NOT EXISTS messages_screenshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_request_id uuid NOT NULL REFERENCES analysis_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text CHECK (type IN ('message', 'screenshot')) NOT NULL,
  content text,
  file_url text,
  file_name text,
  file_size integer,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  
  -- Ensure either content (for messages) or file_url (for screenshots) is provided
  CONSTRAINT content_or_file_check CHECK (
    (type = 'message' AND content IS NOT NULL AND file_url IS NULL) OR
    (type = 'screenshot' AND file_url IS NOT NULL AND content IS NULL)
  )
);

-- Enable RLS
ALTER TABLE messages_screenshots ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can read own messages and screenshots"
  ON messages_screenshots
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own messages and screenshots"
  ON messages_screenshots
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own messages and screenshots"
  ON messages_screenshots
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own messages and screenshots"
  ON messages_screenshots
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_messages_screenshots_analysis_request_id ON messages_screenshots(analysis_request_id);
CREATE INDEX IF NOT EXISTS idx_messages_screenshots_user_id ON messages_screenshots(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_screenshots_type ON messages_screenshots(type);