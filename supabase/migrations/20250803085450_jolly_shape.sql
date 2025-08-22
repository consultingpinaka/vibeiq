/*
  # Add person analysis tables

  1. New Tables
    - `persons`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `name` (text)
      - `age` (integer)
      - `relationship_type` (text with check constraint)
      - `more_about_person` (text)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

    - `person_analyses`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `person_id` (uuid, foreign key to persons)
      - `chat_screenshots` (jsonb array)
      - `chat_text_file_url` (text)
      - `additional_details` (text)
      - `analysis_result` (jsonb)
      - `status` (text with check constraint)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on both tables
    - Add policies for authenticated users to manage their own data

  3. Indexes
    - Add indexes for frequently queried columns
*/

-- Create persons table
CREATE TABLE IF NOT EXISTS persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  age integer NOT NULL,
  relationship_type text NOT NULL,
  more_about_person text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create person_analyses table
CREATE TABLE IF NOT EXISTS person_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
  chat_screenshots jsonb DEFAULT '[]'::jsonb,
  chat_text_file_url text,
  additional_details text,
  analysis_result jsonb DEFAULT '{}'::jsonb,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add check constraints
ALTER TABLE persons ADD CONSTRAINT persons_age_check 
CHECK (age >= 1 AND age <= 120);

ALTER TABLE persons ADD CONSTRAINT persons_relationship_type_check 
CHECK (relationship_type = ANY (ARRAY['romantic'::text, 'work_colleague'::text, 'friendship'::text, 'other'::text]));

ALTER TABLE person_analyses ADD CONSTRAINT person_analyses_status_check 
CHECK (status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text]));

-- Enable RLS
ALTER TABLE persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE person_analyses ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for persons table
CREATE POLICY "Users can read own persons"
  ON persons
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own persons"
  ON persons
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own persons"
  ON persons
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own persons"
  ON persons
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create RLS policies for person_analyses table
CREATE POLICY "Users can read own person analyses"
  ON person_analyses
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own person analyses"
  ON person_analyses
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own person analyses"
  ON person_analyses
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own person analyses"
  ON person_analyses
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_persons_user_id ON persons(user_id);
CREATE INDEX IF NOT EXISTS idx_persons_relationship_type ON persons(relationship_type);
CREATE INDEX IF NOT EXISTS idx_person_analyses_user_id ON person_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_person_analyses_person_id ON person_analyses(person_id);
CREATE INDEX IF NOT EXISTS idx_person_analyses_status ON person_analyses(status);

-- Create updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_persons_updated_at
  BEFORE UPDATE ON persons
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_person_analyses_updated_at
  BEFORE UPDATE ON person_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();