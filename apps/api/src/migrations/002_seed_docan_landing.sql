-- System seller that owns the landing page: pricing "fake door" clicks are recorded against it.
-- The password hash is not a valid bcrypt hash, so nobody can log in as this account.
INSERT INTO seller (email, password_hash, handle, display_name, bio)
VALUES ('team@docan.kz', '!disabled', 'docan', 'Docan', 'Витрина и заказы в одной ссылке')
ON CONFLICT DO NOTHING;
