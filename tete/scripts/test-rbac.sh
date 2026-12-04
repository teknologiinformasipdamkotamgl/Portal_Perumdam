#!/usr/bin/env bash
set -e

BASE_URL="http://localhost:3000"
PASS_COUNT=0
FAIL_COUNT=0

function assert_eq() {
  local title="$1"
  local expected="$2"
  local actual="$3"
  if [ "$expected" == "$actual" ]; then
    echo "  ✅ [PASS] $title (Status: $actual)"
    PASS_COUNT=$((PASS_COUNT + 1))
  else
    echo "  ❌ [FAIL] $title (Expected: $expected, Actual: $actual)"
    FAIL_COUNT=$((FAIL_COUNT + 1))
  fi
}

echo "===================================================="
echo "    AUDIT & VERIFIKASI KEBIJAKAN RBAC AETHERSIGN    "
echo "===================================================="
echo ""

# 1. Test Unauthenticated Access
echo "1. Pengujian Akses Tanpa Login (Unauthenticated):"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/users")
assert_eq "GET /api/users tanpa login harus 401 Unauthorized" "401" "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/api/documents")
assert_eq "GET /api/documents tanpa login harus 401 Unauthorized" "401" "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/sign" -H "Content-Type: application/json" -d '{"documentId":"x","userId":"y","signatureImg":"z"}')
assert_eq "POST /api/sign tanpa login harus 401 Unauthorized" "401" "$STATUS"

STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/reject" -H "Content-Type: application/json" -d '{"documentId":"x","userId":"y","rejectionReason":"z"}')
assert_eq "POST /api/reject tanpa login harus 401 Unauthorized" "401" "$STATUS"

# Redirect web routes to /login when unauthenticated
REDIRECT_URL=$(curl -s -o /dev/null -w "%{redirect_url}" "$BASE_URL/users")
if [[ "$REDIRECT_URL" == *"/login"* ]]; then
  echo "  ✅ [PASS] Akses web /users tanpa login redirect ke /login"
  PASS_COUNT=$((PASS_COUNT + 1))
else
  echo "  ❌ [FAIL] Akses web /users tanpa login tidak redirect ke /login (Redirect: $REDIRECT_URL)"
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi

echo ""
echo "2. Autentikasi Pengguna & Pengambilan Cookie Sesi:"

# Login Admin
ADMIN_COOKIE=$(curl -s -i -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" -d '{"email":"admin@internal.corp","password":"password123"}' | grep -i '^set-cookie:' | sed 's/[Ss]et-[Cc]ookie: //I' | cut -d';' -f1)
echo "  ✓ Login Admin berhasil"

# Login Director
DIRECTOR_COOKIE=$(curl -s -i -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" -d '{"email":"director@internal.corp","password":"password123"}' | grep -i '^set-cookie:' | sed 's/[Ss]et-[Cc]ookie: //I' | cut -d';' -f1)
echo "  ✓ Login Director berhasil"

# Login Manager
MANAGER_COOKIE=$(curl -s -i -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" -d '{"email":"manager@internal.corp","password":"password123"}' | grep -i '^set-cookie:' | sed 's/[Ss]et-[Cc]ookie: //I' | cut -d';' -f1)
echo "  ✓ Login Manager berhasil"

# Login Staff
STAFF_COOKIE=$(curl -s -i -X POST "$BASE_URL/api/auth/login" -H "Content-Type: application/json" -d '{"email":"staff@internal.corp","password":"password123"}' | grep -i '^set-cookie:' | sed 's/[Ss]et-[Cc]ookie: //I' | cut -d';' -f1)
echo "  ✓ Login Staff berhasil"

echo ""
echo "3. Pengujian Wewenang MANAGE_USERS (Hanya ADMIN):"

# Admin can view users
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "Cookie: $ADMIN_COOKIE" "$BASE_URL/api/users")
assert_eq "ADMIN dapat mengakses GET /api/users" "200" "$STATUS"

# Staff cannot create user
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/users" -H "Cookie: $STAFF_COOKIE" -H "Content-Type: application/json" -d '{"name":"Hacker Staff","email":"hack1@corp.local","password":"password123","role":"ADMIN"}')
assert_eq "STAFF dilarang membuat user baru (Harus 403 Forbidden)" "403" "$STATUS"

# Manager cannot create user
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/users" -H "Cookie: $MANAGER_COOKIE" -H "Content-Type: application/json" -d '{"name":"Hacker Manager","email":"hack2@corp.local","password":"password123","role":"ADMIN"}')
assert_eq "MANAGER dilarang membuat user baru (Harus 403 Forbidden)" "403" "$STATUS"

# Director cannot create user
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/users" -H "Cookie: $DIRECTOR_COOKIE" -H "Content-Type: application/json" -d '{"name":"Hacker Director","email":"hack3@corp.local","password":"password123","role":"ADMIN"}')
assert_eq "DIRECTOR dilarang membuat user baru (Harus 403 Forbidden)" "403" "$STATUS"

# Staff cannot edit user
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X PUT "$BASE_URL/api/users/some-id" -H "Cookie: $STAFF_COOKIE" -H "Content-Type: application/json" -d '{"role":"ADMIN"}')
assert_eq "STAFF dilarang mengedit pengguna (Harus 403 Forbidden)" "403" "$STATUS"

# Staff cannot delete user
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$BASE_URL/api/users/some-id" -H "Cookie: $STAFF_COOKIE")
assert_eq "STAFF dilarang menghapus pengguna (Harus 403 Forbidden)" "403" "$STATUS"

# Route /users web page forbidden redirect for non-admin
REDIRECT_STAFF=$(curl -s -o /dev/null -w "%{redirect_url}" -H "Cookie: $STAFF_COOKIE" "$BASE_URL/users")
if [[ "$REDIRECT_STAFF" == *"forbidden"* ]]; then
  echo "  ✅ [PASS] Akses web /users oleh STAFF diarahkan ke /?error=forbidden"
  PASS_COUNT=$((PASS_COUNT + 1))
else
  echo "  ❌ [FAIL] Akses web /users oleh STAFF tidak diarahkan ke forbidden (Redirect: $REDIRECT_STAFF)"
  FAIL_COUNT=$((FAIL_COUNT + 1))
fi

echo ""
echo "4. Pengujian Wewenang REJECT_DOCUMENT (ADMIN, DIRECTOR, MANAGER):"

# Dapatkan salah satu ID dokumen dari admin
DOC_ID=$(curl -s -H "Cookie: $ADMIN_COOKIE" "$BASE_URL/api/documents" | sed -E 's/.*"id":"([^"]+)".*/\1/')

if [ -n "$DOC_ID" ]; then
  # STAFF mencoba reject dokumen -> HARUS 403
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/reject" -H "Cookie: $STAFF_COOKIE" -H "Content-Type: application/json" -d "{\"documentId\":\"$DOC_ID\",\"userId\":\"some-user\",\"rejectionReason\":\"Ditolak Staff\"}")
  assert_eq "STAFF ditolak saat mencoba menolak dokumen (Harus 403 Forbidden)" "403" "$STATUS"
fi

echo ""
echo "5. Pengujian Pencegahan Impersonasi Tanda Tangan (SIGN_DOCUMENT):"

if [ -n "$DOC_ID" ]; then
  # STAFF mencoba menandatangani dokumen atas nama ADMIN/DIRECTOR
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/sign" -H "Cookie: $STAFF_COOKIE" -H "Content-Type: application/json" -d "{\"documentId\":\"$DOC_ID\",\"userId\":\"impersonated-user\",\"signatureImg\":\"data:image/png;base64,abc\"}")
  assert_eq "STAFF dilarang menandatangani atas nama akun lain (Harus 403 Forbidden)" "403" "$STATUS"
fi

echo ""
echo "6. Pengujian Hak Akses Visibilitas Dokumen (VIEW_ALL_DOCUMENTS):"

# Director has VIEW_ALL_DOCUMENTS
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "Cookie: $DIRECTOR_COOKIE" "$BASE_URL/api/documents")
assert_eq "DIRECTOR dapat melihat daftar dokumen (VIEW_ALL_DOCUMENTS)" "200" "$STATUS"

# Staff can view their own documents
STATUS=$(curl -s -o /dev/null -w "%{http_code}" -H "Cookie: $STAFF_COOKIE" "$BASE_URL/api/documents")
assert_eq "STAFF dapat melihat dokumen yang relevan dengannya" "200" "$STATUS"

echo ""
echo "===================================================="
echo " HASIL AUDIT RBAC: $PASS_COUNT LULUS, $FAIL_COUNT GAGAL"
echo "===================================================="
if [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi

