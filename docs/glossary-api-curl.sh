#!/usr/bin/env bash
# Glossary API — curl 自測範例（對應前後端時序：開頁、選項、套用篩選）
# 用法：在專案根目錄執行  bash docs/glossary-api-curl.sh
# 或：  BASE_URL=http://127.0.0.1:8080 bash docs/glossary-api-curl.sh

set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"

echo "=== BASE_URL=$BASE_URL ==="
echo

echo "--- 1a 打開頁面：取得 SPA ---"
curl -sS -D - -o /dev/null "$BASE_URL/" | head -n 15
echo "(若要存檔：curl -sS -o /tmp/index.html $BASE_URL/)"
echo

echo "--- 1a 詞條列表（初次載入，預設分頁排序）---"
curl -sS -G "$BASE_URL/api/glossary/terms" \
  --data-urlencode "page=1" \
  --data-urlencode "pageSize=10" \
  --data-urlencode "sortBy=updatedAt" \
  --data-urlencode "sortOrder=desc" | head -c 800
echo
echo "…（輸出截斷）"
echo

echo "--- 1a 三個下拉初值（可並行自測：三個終端各跑一行）---"
curl -sS -G "$BASE_URL/api/glossary/terms/options/business-domains" | head -c 400
echo
curl -sS -G "$BASE_URL/api/glossary/terms/options/sub-modules" | head -c 400
echo
curl -sS -G "$BASE_URL/api/glossary/terms/options/owners" | head -c 400
echo
echo

echo "--- 1b 下拉遠端搜尋（範例關鍵字，請依你庫裡實際資料修改）---"
curl -sS -G "$BASE_URL/api/glossary/terms/options/business-domains" \
  --data-urlencode "q=Fin"
echo
curl -sS -G "$BASE_URL/api/glossary/terms/options/sub-modules" \
  --data-urlencode "q=rep"
echo
curl -sS -G "$BASE_URL/api/glossary/terms/options/owners" \
  --data-urlencode "q=team"
echo
echo

echo "--- 1c Apply：關鍵字 + 多選篩選（重複同名參數 = IN 查詢）---"
curl -sS -G "$BASE_URL/api/glossary/terms" \
  --data-urlencode "page=1" \
  --data-urlencode "pageSize=10" \
  --data-urlencode "sortBy=updatedAt" \
  --data-urlencode "sortOrder=desc" \
  --data-urlencode "q=revenue" \
  --data-urlencode "businessDomain=Finance" \
  --data-urlencode "businessDomain=Sales" \
  --data-urlencode "status=active" \
  --data-urlencode "status=draft" | head -c 900
echo
echo "…（輸出截斷）"
echo

echo "--- 其他：關鍵字搜尋（會匹配 name / englishName / description / formula / sqlInfo）---"
curl -sS -G "$BASE_URL/api/glossary/terms" \
  --data-urlencode "page=1" \
  --data-urlencode "pageSize=5" \
  --data-urlencode "sortBy=name" \
  --data-urlencode "sortOrder=asc" \
  --data-urlencode "q=order" | head -c 600
echo
echo

echo "--- 其他：一次取得三類選項彙總（各最多 50）---"
curl -sS "$BASE_URL/api/glossary/terms/options" | head -c 500
echo
echo

echo "完成。若要漂亮輸出 JSON，可加上：| python3 -m json.tool"
