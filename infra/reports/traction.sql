-- Aggregates only. Excludes the system landing seller and load-test shops.
WITH s AS (SELECT * FROM seller WHERE handle <> 'docan' AND handle NOT LIKE 'lt\_shop\_%'),
     o AS (SELECT o.* FROM orders o JOIN s ON s.id = o.seller_id)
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
ORDER BY 1;
