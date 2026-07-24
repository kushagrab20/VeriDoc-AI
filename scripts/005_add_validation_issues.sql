-- Add validation_issues column to store human-readable validation reasons
ALTER TABLE provider_data ADD COLUMN IF NOT EXISTS validation_issues TEXT[];

-- Add comment for documentation
COMMENT ON COLUMN provider_data.validation_issues IS 'Array of human-readable validation issues explaining confidence score deductions';
