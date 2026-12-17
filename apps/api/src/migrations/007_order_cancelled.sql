-- #96: a seller can cancel an accepted order (buyer disappeared). Status stays a closed set.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('new','accepted','declined','paid','cancelled'));
