-- Shop photo shown on the public page and in the dashboard. NULL = letter avatar.
ALTER TABLE seller ADD COLUMN IF NOT EXISTS avatar_url TEXT;
