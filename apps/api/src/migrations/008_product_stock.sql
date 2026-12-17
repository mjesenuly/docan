-- #110 (from interviews): optional stock per product. NULL = not tracked.
ALTER TABLE product ADD COLUMN IF NOT EXISTS stock INT CHECK (stock IS NULL OR stock >= 0);
