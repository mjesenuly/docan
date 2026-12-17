-- Aggregates only. Excludes the system landing seller and load-test shops.
WITH s AS (SELECT * FROM seller WHERE handle <> 'docan' AND handle NOT LIKE 'lt\_shop\_%'),
     o AS (SELECT o.* FROM orders o JOIN s ON s.id = o.seller_id),
     -- Activity events per shop: seller side (products, photos) and buyer side (orders, shop visits).
     ev AS (
       SELECT p.seller_id, p.created_at AS at, 'seller' AS side FROM product p JOIN s ON s.id = p.seller_id
       UNION ALL SELECT i.seller_id, i.created_at, 'seller' FROM image i JOIN s ON s.id = i.seller_id
       UNION ALL SELECT o.seller_id, o.created_at, 'buyer' FROM o
       UNION ALL SELECT c.seller_id, c.created_at, 'buyer' FROM click c JOIN s ON s.id = c.seller_id),
     shop AS (
       SELECT s.id, row_number() OVER (ORDER BY s.created_at, s.id) AS n,
              floor(extract(epoch FROM now() - s.created_at) / 86400)::int AS age_d,
              (s.telegram_chat_id IS NOT NULL) AS tg,
              (SELECT count(*) FROM product p WHERE p.seller_id = s.id) AS products,
              (SELECT count(*) FROM o WHERE o.seller_id = s.id) AS orders,
              (SELECT count(*) FROM o WHERE o.seller_id = s.id AND o.status IN ('accepted','paid')) AS won,
              (SELECT max(at) FROM ev WHERE ev.seller_id = s.id) AS last_at,
              s.created_at
       FROM s)
SELECT 'shops_created' AS metric, count(*)::text AS value FROM s
UNION ALL SELECT 'shops_with_products', count(DISTINCT p.seller_id)::text FROM product p JOIN s ON s.id = p.seller_id
UNION ALL SELECT 'shops_with_telegram', count(*)::text FROM s WHERE telegram_chat_id IS NOT NULL
UNION ALL SELECT 'shops_with_orders', count(DISTINCT seller_id)::text FROM o
UNION ALL SELECT 'orders_total', count(*)::text FROM o
UNION ALL SELECT 'orders_accepted_or_paid', count(*)::text FROM o WHERE status IN ('accepted','paid')
UNION ALL SELECT 'distinct_buyer_phones', count(DISTINCT buyer_phone)::text FROM o
UNION ALL SELECT 'shops_referred_by_another_shop', count(*)::text FROM s WHERE referred_by_handle IS NOT NULL AND referred_by_handle <> ''
UNION ALL SELECT 'first_shop_created_utc', to_char(min(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') FROM s
UNION ALL SELECT 'last_shop_created_utc', to_char(max(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') FROM s
UNION ALL SELECT 'clicks_' || coalesce(nullif(c.utm_source, ''), 'direct'), count(*)::text FROM click c JOIN s ON s.id = c.seller_id GROUP BY c.utm_source
UNION ALL SELECT 'pricing_' || c.target, count(*)::text FROM click c JOIN seller l ON l.id = c.seller_id AND l.handle = 'docan' WHERE c.target LIKE 'plan:%' GROUP BY c.target
UNION ALL SELECT 'sellers_active_after_day1', count(*)::text FROM s WHERE EXISTS (SELECT 1 FROM product p WHERE p.seller_id = s.id AND p.created_at > s.created_at + interval '1 day')
UNION ALL SELECT 'shops_active_7d', count(DISTINCT seller_id)::text FROM ev WHERE at > now() - interval '7 days'
UNION ALL SELECT 'shops_seller_active_7d', count(DISTINCT seller_id)::text FROM ev WHERE side = 'seller' AND at > now() - interval '7 days'
UNION ALL SELECT 'shops_aha_accepted_order', count(*)::text FROM shop WHERE won > 0
UNION ALL SELECT 'shops_age_ge_7d', count(*)::text FROM shop WHERE age_d >= 7
UNION ALL SELECT 'shops_retained_d7', count(*)::text FROM shop WHERE age_d >= 7
  AND EXISTS (SELECT 1 FROM ev WHERE ev.seller_id = shop.id AND ev.at >= shop.created_at + interval '7 days' AND ev.at < shop.created_at + interval '14 days')
UNION ALL SELECT 'shop_' || lpad(n::text, 2, '0'),
  'age ' || age_d || 'd · products ' || products || ' · orders ' || orders || ' (accepted/paid ' || won || ')'
  || ' · last activity ' || coalesce(floor(extract(epoch FROM now() - last_at) / 86400)::int || 'd ago', 'none')
  || ' · telegram ' || CASE WHEN tg THEN 'yes' ELSE 'no' END
  FROM shop
ORDER BY 1;
