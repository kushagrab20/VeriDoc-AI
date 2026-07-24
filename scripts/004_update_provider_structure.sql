-- Update provider_data table to match required structure
-- Drop old columns and add new ones

-- Add new columns
ALTER TABLE provider_data ADD COLUMN IF NOT EXISTS license_number TEXT;
ALTER TABLE provider_data ADD COLUMN IF NOT EXISTS license_expiry DATE;
ALTER TABLE provider_data ADD COLUMN IF NOT EXISTS hospital_name TEXT;
ALTER TABLE provider_data ADD COLUMN IF NOT EXISTS needs_review BOOLEAN DEFAULT false;

-- Drop old columns that are not needed
ALTER TABLE provider_data DROP COLUMN IF EXISTS npi;
ALTER TABLE provider_data DROP COLUMN IF EXISTS address;
ALTER TABLE provider_data DROP COLUMN IF EXISTS raw_data;

-- Update status check constraint to use correct values
ALTER TABLE provider_data DROP CONSTRAINT IF EXISTS provider_data_status_check;
ALTER TABLE provider_data ADD CONSTRAINT provider_data_status_check 
  CHECK (status IN ('Verified', 'Pending', 'Flagged'));

-- Rename created_at to uploaded_at for clarity
ALTER TABLE provider_data RENAME COLUMN created_at TO uploaded_at;

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_provider_data_license ON provider_data(license_number);
CREATE INDEX IF NOT EXISTS idx_provider_data_hospital ON provider_data(hospital_name);
CREATE INDEX IF NOT EXISTS idx_provider_data_needs_review ON provider_data(needs_review);
