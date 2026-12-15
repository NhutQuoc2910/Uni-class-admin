#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH='' cd -- "$(dirname "$0")" && pwd -P)
REPO_ROOT=$(CDPATH='' cd -- "$SCRIPT_DIR/../.." && pwd -P)
CHECK_SCRIPT="$SCRIPT_DIR/check-admin.sh"

PASS_COUNT=0
fail() {
  echo "FAIL: $*" >&2
  exit 1
}

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  echo "PASS [$PASS_COUNT]: $*"
}

expect_exit() {
  local expected=$1
  shift
  local rc=0
  "$@" >/dev/null 2>&1 || rc=$?
  if [ "$rc" -ne "$expected" ]; then
    fail "expected exit $expected, got $rc for: $*"
  fi
}

expect_nonzero() {
  local rc=0
  "$@" >/dev/null 2>&1 || rc=$?
  if [ "$rc" -eq 0 ]; then
    fail "expected non-zero exit, got 0 for: $*"
  fi
}

[ -x "$CHECK_SCRIPT" ] || fail "missing executable $CHECK_SCRIPT"

TMP_ROOT=$(mktemp -d)
TEST_ID="admtdd$$"
ADM_PROJ="uniclass-adm-${TEST_ID}"
EDGE_NET="uniclass-adm-edge-${TEST_ID}"
HTTP_PID=""
TEST_ROLLBACK_TAG=""

cleanup() {
  if [ -n "$HTTP_PID" ]; then
    kill "$HTTP_PID" >/dev/null 2>&1 || true
    wait "$HTTP_PID" 2>/dev/null || true
  fi
  chmod -R u+rwX "$TMP_ROOT" >/dev/null 2>&1 || true
  if [ -f "$TMP_ROOT/admin.env" ]; then
    docker compose --env-file "$TMP_ROOT/admin.env" -p "$ADM_PROJ" \
      -f "$REPO_ROOT/compose.yml" -f "$REPO_ROOT/compose.vps.yml" \
      down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  if [ -n "$TEST_ROLLBACK_TAG" ]; then
    docker rmi "$TEST_ROLLBACK_TAG" >/dev/null 2>&1 || true
  fi
  docker rm -f "foreign-port-${TEST_ID}" "admin-upload-upstream-${TEST_ID}" \
    "admin-rollback-other-${TEST_ID}" >/dev/null 2>&1 || true
  docker network rm "$EDGE_NET" >/dev/null 2>&1 || true
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

# ==============================================================================
# 1. checkout-sha tests
# ==============================================================================
GIT_FIX="$TMP_ROOT/git"
mkdir -p "$GIT_FIX"
git init --bare -b main "$GIT_FIX/origin.git" >/dev/null
git clone "$GIT_FIX/origin.git" "$GIT_FIX/work" >/dev/null 2>&1
git -C "$GIT_FIX/work" config user.email "ci@example.test"
git -C "$GIT_FIX/work" config user.name "CI Test"
printf 'v1\n' > "$GIT_FIX/work/index.txt"
git -C "$GIT_FIX/work" add index.txt
git -C "$GIT_FIX/work" commit -m "c1" >/dev/null
SHA_C1=$(git -C "$GIT_FIX/work" rev-parse HEAD)
git -C "$GIT_FIX/work" push -u origin main >/dev/null 2>&1

git clone "$GIT_FIX/origin.git" "$GIT_FIX/vps" >/dev/null 2>&1
printf 'v2\n' > "$GIT_FIX/work/index.txt"
git -C "$GIT_FIX/work" commit -am "c2" >/dev/null
SHA_C2=$(git -C "$GIT_FIX/work" rev-parse HEAD)
printf 'v3\n' > "$GIT_FIX/work/index.txt"
git -C "$GIT_FIX/work" commit -am "c3" >/dev/null
SHA_C3=$(git -C "$GIT_FIX/work" rev-parse HEAD)
git -C "$GIT_FIX/work" push origin main >/dev/null 2>&1

expect_exit 10 env ADMIN_REPO_DIR="$GIT_FIX/vps" "$CHECK_SCRIPT" checkout-sha "$SHA_C2"
[ "$(git -C "$GIT_FIX/vps" rev-parse HEAD)" = "$SHA_C1" ] || fail "superseded SHA moved HEAD"
pass "checkout-sha skips superseded SHA with exit 10"

printf 'dirty\n' > "$GIT_FIX/vps/untracked.txt"
expect_exit 1 env ADMIN_REPO_DIR="$GIT_FIX/vps" "$CHECK_SCRIPT" checkout-sha "$SHA_C3"
rm -f "$GIT_FIX/vps/untracked.txt"
pass "checkout-sha stops on dirty checkout"

env ADMIN_REPO_DIR="$GIT_FIX/vps" "$CHECK_SCRIPT" checkout-sha "$SHA_C3" >/dev/null
[ "$(git -C "$GIT_FIX/vps" rev-parse HEAD)" = "$SHA_C3" ] || fail "did not fast-forward to SHA_C3"
pass "checkout-sha fast-forwards cleanly to target SHA"

# ==============================================================================
# 2. preflight + Certbot TLS permissions + nginx -t / nginx -T tests
# ==============================================================================
TLS_DIR="$TMP_ROOT/tls"
mkdir -p "$TLS_DIR"

openssl req -x509 -nodes -newkey rsa:2048 \
  -keyout "$TLS_DIR/privkey.pem" \
  -out "$TLS_DIR/fullchain.pem" \
  -days 2 \
  -subj "/CN=uniclass.test.local" >/dev/null 2>&1

openssl req -x509 -nodes -newkey rsa:2048 \
  -keyout "$TLS_DIR/other-privkey.pem" \
  -out "$TLS_DIR/other-fullchain.pem" \
  -days 2 \
  -subj "/CN=other.test.local" >/dev/null 2>&1

printf 'NOT A PEM CERTIFICATE\n' > "$TLS_DIR/corrupt-fullchain.pem"

umask 077
cat > "$TMP_ROOT/admin.env" <<EOF
ADMIN_HOSTNAME=uniclass.test.local
ADMIN_TLS_FULLCHAIN=$TLS_DIR/fullchain.pem
ADMIN_TLS_KEY=$TLS_DIR/privkey.pem
ADMIN_BIND_ADDRESS=127.0.0.1
ADMIN_HTTP_PORT=28081
ADMIN_PUBLIC_HTTP_PORT=28080
ADMIN_HTTPS_PORT=28443
UNICLASS_EDGE_NETWORK=$EDGE_NET
EOF
chmod 0600 "$TMP_ROOT/admin.env"

# 2a. Missing env file fails
expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/missing.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight
pass "preflight stops when admin-vps.env is missing"

# 2b. Insecure env file mode fails
cp "$TMP_ROOT/admin.env" "$TMP_ROOT/insecure.env"
chmod 0644 "$TMP_ROOT/insecure.env"
expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/insecure.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight
pass "preflight stops when admin-vps.env permissions are wider than 0600"

# 2c. Missing shared network fails
expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/admin.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight
pass "preflight stops when shared network uniclass-edge does not exist"

docker network create "$EDGE_NET" >/dev/null

# Build candidate admin-web image once for nginx -t / nginx -T checks
docker compose --env-file "$TMP_ROOT/admin.env" -p "$ADM_PROJ" \
  -f "$REPO_ROOT/compose.yml" -f "$REPO_ROOT/compose.vps.yml" \
  build admin-web >/dev/null

# 2d. Simulate SSH user NOT having read permission on TLS private key (chmod 0000 on host),
# while Docker daemon bind-mounts it and root Nginx master inside container has CAP_DAC_OVERRIDE!
chmod 0000 "$TLS_DIR/privkey.pem"
if [ -r "$TLS_DIR/privkey.pem" ]; then
  fail "expected host user NOT to have read permission on 0000 privkey.pem"
fi

env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/admin.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight >/dev/null
pass "preflight succeeds without host-user test -r on private key"

env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/admin.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" verify-nginx >/dev/null
pass "verify-nginx renders vps.conf.template via default entrypoint and passes when SSH user cannot read private key"

chmod 0600 "$TLS_DIR/privkey.pem"

# 2e. Mismatched cert and private key MUST fail verify-nginx before service swap
cat > "$TMP_ROOT/mismatch.env" <<EOF
ADMIN_HOSTNAME=uniclass.test.local
ADMIN_TLS_FULLCHAIN=$TLS_DIR/fullchain.pem
ADMIN_TLS_KEY=$TLS_DIR/other-privkey.pem
ADMIN_BIND_ADDRESS=127.0.0.1
ADMIN_HTTP_PORT=28081
ADMIN_PUBLIC_HTTP_PORT=28080
ADMIN_HTTPS_PORT=28443
UNICLASS_EDGE_NETWORK=$EDGE_NET
EOF
chmod 0600 "$TMP_ROOT/mismatch.env"

expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/mismatch.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" verify-nginx
pass "verify-nginx fails when TLS certificate and private key do not match"

# 2f. Corrupt/unreadable certificate MUST fail verify-nginx before service swap
cat > "$TMP_ROOT/corrupt.env" <<EOF
ADMIN_HOSTNAME=uniclass.test.local
ADMIN_TLS_FULLCHAIN=$TLS_DIR/corrupt-fullchain.pem
ADMIN_TLS_KEY=$TLS_DIR/privkey.pem
ADMIN_BIND_ADDRESS=127.0.0.1
ADMIN_HTTP_PORT=28081
ADMIN_PUBLIC_HTTP_PORT=28080
ADMIN_HTTPS_PORT=28443
UNICLASS_EDGE_NETWORK=$EDGE_NET
EOF
chmod 0600 "$TMP_ROOT/corrupt.env"

expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/corrupt.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" verify-nginx
pass "verify-nginx fails when TLS certificate is invalid"

# UDP on the same address and port does not block a TCP deployment.
docker run -d --name "foreign-port-${TEST_ID}" -p 127.0.0.1:28081:80/udp nginx:1.28-alpine >/dev/null
env ADMIN_REPO_DIR="$REPO_ROOT" ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/admin.env" EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight >/dev/null
docker rm -f "foreign-port-${TEST_ID}" >/dev/null
pass "preflight permits a foreign UDP mapping on the same TCP port"

# 2g. Foreign container occupying target port stops preflight
docker run -d --name "foreign-port-${TEST_ID}" -p 127.0.0.1:28081:80 nginx:1.28-alpine >/dev/null
expect_nonzero env \
  ADMIN_REPO_DIR="$REPO_ROOT" \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ADMIN_ENV_FILE="$TMP_ROOT/admin.env" \
  EXPECTED_EDGE_NETWORK="$EDGE_NET" \
  "$CHECK_SCRIPT" preflight
docker rm -f "foreign-port-${TEST_ID}" >/dev/null
pass "preflight stops when a foreign container occupies an admin-web published port"

# 2h. Start admin-web and test preserve-rollback
docker compose --env-file "$TMP_ROOT/admin.env" -p "$ADM_PROJ" \
  -f "$REPO_ROOT/compose.yml" -f "$REPO_ROOT/compose.vps.yml" \
  up -d --no-deps --no-build admin-web >/dev/null

ADM_CID=$(docker ps -q --filter "label=com.docker.compose.project=${ADM_PROJ}" --filter "label=com.docker.compose.service=admin-web")
ADM_IMG=$(docker inspect --format '{{.Image}}' "$ADM_CID")
RB_OUT=$(env \
  ADMIN_PROJECT_NAME="$ADM_PROJ" \
  ROLLBACK_TAG_PREFIX="uniclass-adm-prev-${TEST_ID}" \
  "$CHECK_SCRIPT" preserve-rollback)
TEST_ROLLBACK_TAG=$(printf '%s\n' "$RB_OUT" | sed -n 's/^ROLLBACK_TAG=//p')
[ -n "$TEST_ROLLBACK_TAG" ] || fail "preserve-rollback did not emit ROLLBACK_TAG"
[ "$(docker image inspect --format '{{.Id}}' "$TEST_ROLLBACK_TAG")" = "$ADM_IMG" ] \
  || fail "admin rollback tag did not resolve to running container image ID"
pass "preserve-rollback tags running admin-web image ID and verifies resolution"

# Probe the live Nginx configuration with one large body on each API route.
cat > "$TMP_ROOT/upload-upstream.conf" <<'NGINX'
server {
    listen 8080;
    client_max_body_size 30m;
    location = /api/v1/storage/upload {
        if ($http_authorization != "Bearer test-upload") { return 401; }
        return 204;
    }
    location = /v3/api-docs {
        default_type application/json;
        return 200 '{"openapi":"3.0.1","servers":[{"url":"http://$host","description":"Generated server url"}],"paths":{}}';
    }
    location / { return 200 "upstream $http_x_forwarded_proto $uri"; }
}
NGINX
docker run -d --name "admin-upload-upstream-${TEST_ID}" --network "$EDGE_NET" \
  --network-alias edulens-backend \
  -v "$TMP_ROOT/upload-upstream.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.28-alpine >/dev/null
truncate -s 2M "$TMP_ROOT/upload.bin"
large_request_status() {
  curl -ksS --max-time 5 --output /dev/null --write-out '%{http_code}' \
    -H 'Authorization: Bearer test-upload' -H 'Expect:' --data-binary "@$TMP_ROOT/upload.bin" \
    "https://127.0.0.1:28443$1"
}
upload_status=
for _ in {1..20}; do
  upload_status=$(large_request_status /api/v1/storage/upload 2>/dev/null) || true
  [ "$upload_status" = 204 ] && break
  sleep 0.25
done
[ "$upload_status" = 204 ] || fail "large storage upload did not reach upstream (HTTP $upload_status)"
[ "$(large_request_status /api/v1/auth/login)" = 413 ] || fail "large body was accepted on login"
pass "Nginx grants the larger body limit only on storage upload and still forwards authorization"

for path in /swagger-ui.html /swagger-ui/index.html /swagger-ui/swagger-ui.css /v3/api-docs/swagger-config; do
  swagger_response=$(curl -kfsS --max-time 5 "https://127.0.0.1:28443$path")
  [ "$swagger_response" = "upstream https $path" ] || fail "Swagger path $path did not reach the HTTPS backend proxy"
done
openapi_response=$(curl -kfsS --max-time 5 https://127.0.0.1:28443/v3/api-docs)
[[ "$openapi_response" == *'"servers":[{"url":"/"'* ]] || fail "Swagger Try it out did not use the current HTTPS origin"
pass "Nginx forwards Swagger UI and OpenAPI routes over HTTPS"

docker stop "$ADM_CID" >/dev/null
docker image rm "$TEST_ROLLBACK_TAG" >/dev/null
preserve_admin_rollback() {
  ADMIN_PROJECT_NAME="$ADM_PROJ" ROLLBACK_TAG_PREFIX="uniclass-adm-prev-${TEST_ID}" \
    "$CHECK_SCRIPT" preserve-rollback
}
RB_OUT=$(preserve_admin_rollback)
[ "$(printf '%s\n' "$RB_OUT" | sed -n 's/^ROLLBACK_TAG=//p')" = "$TEST_ROLLBACK_TAG" ] \
  || fail "stopped admin-web did not yield its image tag"
[ "$(docker image inspect --format '{{.Id}}' "$TEST_ROLLBACK_TAG")" = "$ADM_IMG" ] \
  || fail "stopped admin-web rollback tag did not resolve to its image"
docker create --name "admin-rollback-other-${TEST_ID}" \
  --label "com.docker.compose.project=$ADM_PROJ" --label com.docker.compose.service=admin-web \
  nginx:1.28-alpine >/dev/null
ALLOW_NO_PREVIOUS_CONTAINER=true expect_nonzero preserve_admin_rollback
expect_nonzero env ADMIN_PROJECT_NAME="missing-$ADM_PROJ" "$CHECK_SCRIPT" preserve-rollback
ALLOW_NO_PREVIOUS_CONTAINER=true ADMIN_PROJECT_NAME="missing-$ADM_PROJ" \
  "$CHECK_SCRIPT" preserve-rollback | grep -Fxq 'ROLLBACK_TAG='
pass "preserve-rollback handles a single stopped container, rejects ambiguity, and keeps first install explicit"


# ==============================================================================
# 3. verify-https-web and verify-https-api tests
# ==============================================================================
MOCK_PORT=$((19500 + ($$ % 1000)))
python3 - "$MOCK_PORT" <<'PY' &
import http.server, json, sys

port = int(sys.argv[1])

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass
    def do_GET(self):
        if self.path == "/academics":
            body = b'<!doctype html><html><body><div id="root"></div></body></html>'
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/api/v1/home/summary":
            body = json.dumps({"success": False, "code": 40100, "message": "Unauthorized"}).encode()
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/api-broken-502":
            body = b"502 Bad Gateway"
            self.send_response(502)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        elif self.path == "/array-401":
            body = b"[]"
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

http.server.HTTPServer(("127.0.0.1", port), Handler).serve_forever()
PY
HTTP_PID=$!
mock_url="http://127.0.0.1:${MOCK_PORT}"
mock_ready=false
for _ in {1..20}; do
  if curl -fsS --max-time 0.5 "$mock_url/academics" >/dev/null 2>&1; then
    mock_ready=true
    break
  fi
  kill -0 "$HTTP_PID" 2>/dev/null || fail "mock HTTP server exited before it was ready"
  sleep 0.25
done
[ "$mock_ready" = true ] || fail "mock HTTP server did not become ready"

env VERIFY_RETRIES=2 VERIFY_DELAY_SEC=0 \
  "$CHECK_SCRIPT" verify-https-web "http://127.0.0.1:${MOCK_PORT}/academics" >/dev/null
pass "verify-https-web accepts valid HTML 200 response"

expect_nonzero env VERIFY_RETRIES=2 VERIFY_DELAY_SEC=0 \
  "$CHECK_SCRIPT" verify-https-api "http://127.0.0.1:${MOCK_PORT}/academics"
pass "verify-https-api rejects SPA HTML 200 response"

expect_nonzero env VERIFY_RETRIES=2 VERIFY_DELAY_SEC=0 \
  "$CHECK_SCRIPT" verify-https-api "http://127.0.0.1:${MOCK_PORT}/api-broken-502"
pass "verify-https-api rejects 502 upstream failure even when SPA is 200"

ARRAY_RC=0
ARRAY_OUT=$(env VERIFY_RETRIES=2 VERIFY_DELAY_SEC=0 \
  "$CHECK_SCRIPT" verify-https-api "http://127.0.0.1:${MOCK_PORT}/array-401" 2>&1) || ARRAY_RC=$?
[ "$ARRAY_RC" -ne 0 ] || fail "verify-https-api accepted non-object JSON []"
if ! printf '%s' "$ARRAY_OUT" | grep -Fq "HTTP 401 JSON root is not an object"; then
  echo "$ARRAY_OUT" >&2
  fail "verify-https-api did not emit clean non-object JSON diagnostic"
fi
if printf '%s' "$ARRAY_OUT" | grep -Eq "Traceback|AttributeError"; then
  echo "$ARRAY_OUT" >&2
  fail "verify-https-api crashed with Python traceback on non-object JSON []"
fi
pass "verify-https-api cleanly rejects non-object HTTP 401 JSON without AttributeError"

env VERIFY_RETRIES=2 VERIFY_DELAY_SEC=0 \
  "$CHECK_SCRIPT" verify-https-api "http://127.0.0.1:${MOCK_PORT}/api/v1/home/summary" >/dev/null
pass "verify-https-api accepts HTTP 401 JSON code=40100"

echo "ALL $PASS_COUNT ADMIN CHECK REGRESSION TESTS PASSED"
