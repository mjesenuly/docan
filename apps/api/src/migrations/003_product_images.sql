-- Product photos uploaded from the seller's phone. Stored in Postgres so they are covered by the daily backups.
CREATE TABLE IF NOT EXISTS image (
  token TEXT PRIMARY KEY,
  seller_id BIGINT NOT NULL REFERENCES seller(id) ON DELETE CASCADE,
  mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  bytes BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS image_seller_idx ON image(seller_id);
