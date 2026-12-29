-- Add a reason that admins can store when rejecting a seller application.
ALTER TABLE seller_profiles
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
