-- Create provider_data table for uploaded provider information
CREATE TABLE IF NOT EXISTS provider_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_name TEXT NOT NULL,
  npi TEXT,
  specialty TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  status TEXT CHECK (status IN ('verified', 'pending', 'flagged')),
  raw_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_provider_data_user_id ON provider_data(user_id);
CREATE INDEX IF NOT EXISTS idx_provider_data_status ON provider_data(status);
CREATE INDEX IF NOT EXISTS idx_provider_data_confidence ON provider_data(confidence_score);

-- Enable Row Level Security
ALTER TABLE provider_data ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own provider data"
  ON provider_data FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own provider data"
  ON provider_data FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own provider data"
  ON provider_data FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own provider data"
  ON provider_data FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
