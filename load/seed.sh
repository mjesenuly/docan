#!/usr/bin/env bash
# Creates 5 load-test shops with 4 products each on dev (idempotent). Runs on the CI runner.
set -euo pipefail
API="${BASE_URL:-https://dev.docan.kz}/api/v1"; PW="${LT_PASSWORD:-loadtest-password}"; H=(-H "x-loadtest-token: $LOADTEST_TOKEN" -H 'content-type: application/json')
for i in 1 2 3 4 5; do
  jar=$(mktemp)
  curl -s -c "$jar" "${H[@]}" -d "{\"email\":\"lt_shop_$i@loadtest.docan.kz\",\"password\":\"$PW\",\"handle\":\"lt_shop_$i\"}" "$API/auth/signup" >/dev/null || true
  curl -s -c "$jar" "${H[@]}" -d "{\"email\":\"lt_shop_$i@loadtest.docan.kz\",\"password\":\"$PW\"}" "$API/auth/login" >/dev/null
  n=$(curl -s -b "$jar" "${H[@]}" "$API/me/products" | jq length)
  if [ "$n" -lt 4 ]; then
    for p in "Медовик|9000" "Наполеон|12000" "Бенто-торт|6500" "Капкейки|4800"; do
      curl -s -b "$jar" "${H[@]}" -d "{\"title\":\"${p%%|*}\",\"priceKzt\":${p##*|},\"description\":\"Тестовый товар для нагрузочного теста\"}" "$API/me/products" >/dev/null
    done
  fi
  curl -s -b "$jar" -X PATCH "${H[@]}" -d "{\"displayName\":\"Нагрузочный магазин $i\",\"bio\":\"Витрина для нагрузочного теста\"}" "$API/me" >/dev/null
  echo "lt_shop_$i ready"
done
