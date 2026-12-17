-- Per-shop order numbers (#1, #2, #3…) instead of the global id.
ALTER TABLE seller ADD COLUMN IF NOT EXISTS order_seq INT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS number INT;

-- Backfill existing orders by creation time.
UPDATE orders o SET number = r.rn
FROM (SELECT id, row_number() OVER (PARTITION BY seller_id ORDER BY created_at, id) AS rn FROM orders) r
WHERE o.id = r.id AND o.number IS NULL;
UPDATE seller s SET order_seq = COALESCE((SELECT max(number) FROM orders WHERE seller_id = s.id), 0);

-- Zero-downtime safety: replicas still running the previous version insert without a number;
-- this trigger assigns one under the seller row lock so numbers stay unique.
CREATE OR REPLACE FUNCTION assign_order_number() RETURNS trigger AS $$
BEGIN
  IF NEW.number IS NULL THEN
    UPDATE seller SET order_seq = order_seq + 1 WHERE id = NEW.seller_id RETURNING order_seq INTO NEW.number;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS orders_assign_number ON orders;
CREATE TRIGGER orders_assign_number BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION assign_order_number();

ALTER TABLE orders ALTER COLUMN number SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_seller_number_uq ON orders(seller_id, number);
