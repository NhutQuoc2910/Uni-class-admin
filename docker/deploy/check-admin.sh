#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage:
  check-admin.sh checkout-sha <deploy_sha>
  check-admin.sh preflight
  check-admin.sh preserve-rollback
  check-admin.sh verify-nginx
  check-admin.sh verify-https-web [url]
  check-admin.sh verify-https-api [url]
EOF
  exit 2
}

ADMIN_REPO_DIR="${ADMIN_REPO_DIR:-$PWD}"
ADMIN_PROJECT_NAME="${ADMIN_PROJECT_NAME:-uni-class-admin}"
ADMIN_ENV_FILE="${ADMIN_ENV_FILE:-$HOME/.config/uniclass/admin-vps.env}"
ADMIN_COMPOSE_FILES="${ADMIN_COMPOSE_FILES:-compose.yml:compose.vps.yml}"
EXPECTED_EDGE_NETWORK="${EXPECTED_EDGE_NETWORK:-uniclass-edge}"
MIN_FREE_DISK_KB="${MIN_FREE_DISK_KB:-1048576}"

SCRIPT_TMP_DIR=$(mktemp -d)
chmod 0700 "$SCRIPT_TMP_DIR"
TMP_SEQ=0
cleanup_tmp_dirs() {
  [ -n "${SCRIPT_TMP_DIR:-}" ] && rm -rf "$SCRIPT_TMP_DIR" || true
}
trap cleanup_tmp_dirs EXIT

make_private_tmp_dir() {
  TMP_SEQ=$((TMP_SEQ + 1))
  local d="$SCRIPT_TMP_DIR/sub-$TMP_SEQ"
  mkdir -p "$d"
  chmod 0700 "$d"
  printf '%s\n' "$d"
}

COMPOSE_FILE_ARGS=()
build_compose_file_args() {
  COMPOSE_FILE_ARGS=()
  local IFS=':'
  local f
  for f in $ADMIN_COMPOSE_FILES; do
    [ -n "$f" ] || continue
    case "$f" in
      /*) COMPOSE_FILE_ARGS+=(-f "$f") ;;
      *)  COMPOSE_FILE_ARGS+=(-f "$ADMIN_REPO_DIR/$f") ;;
    esac
  done
  if [ "${#COMPOSE_FILE_ARGS[@]}" -eq 0 ]; then
    echo "ERROR: ADMIN_COMPOSE_FILES produced zero compose files" >&2
    exit 1
  fi
}

run_compose() {
  build_compose_file_args
  (
    cd "$ADMIN_REPO_DIR"
    docker compose --env-file "$ADMIN_ENV_FILE" -p "$ADMIN_PROJECT_NAME" \
      "${COMPOSE_FILE_ARGS[@]}" "$@"
  )
}

cmd_checkout_sha() {
  local deploy_sha=${1:-}
  [ -n "$deploy_sha" ] || { echo "ERROR: checkout-sha requires <deploy_sha>" >&2; exit 2; }
  local expected_branch="${EXPECTED_BRANCH:-main}"
  local remote="${GIT_REMOTE:-origin}"

  (
    cd "$ADMIN_REPO_DIR"
    local cur_branch
    cur_branch=$(git branch --show-current)
    if [ "$cur_branch" != "$expected_branch" ]; then
      echo "ERROR: checkout is on branch '${cur_branch:-DETACHED}', expected '${expected_branch}'" >&2
      exit 1
    fi

    local dirty
    dirty=$(git status --porcelain --untracked-files=all)
    if [ -n "$dirty" ]; then
      echo "ERROR: checkout in $ADMIN_REPO_DIR is not clean; refusing deployment" >&2
      exit 1
    fi

    git fetch "$remote" "$expected_branch"
    local remote_sha local_sha
    remote_sha=$(git rev-parse FETCH_HEAD)
    local_sha=$(git rev-parse HEAD)

    if ! git merge-base --is-ancestor "$local_sha" "$remote_sha"; then
      echo "ERROR: local HEAD ($local_sha) has diverged from $remote/$expected_branch ($remote_sha)" >&2
      exit 1
    fi

    if ! git cat-file -e "${deploy_sha}^{commit}" 2>/dev/null; then
      echo "ERROR: deploy SHA $deploy_sha is not a valid commit object" >&2
      exit 1
    fi

    if [ "$remote_sha" != "$deploy_sha" ]; then
      if git merge-base --is-ancestor "$deploy_sha" "$remote_sha"; then
        echo "SKIP_SUPERSEDED_SHA: $deploy_sha is older than $remote/$expected_branch ($remote_sha); skipping deployment"
        exit 10
      fi
      echo "ERROR: deploy SHA $deploy_sha is not an ancestor of $remote/$expected_branch ($remote_sha)" >&2
      exit 1
    fi

    git merge --ff-only "$deploy_sha"
    if [ "$(git rev-parse HEAD)" != "$deploy_sha" ]; then
      echo "ERROR: HEAD after fast-forward does not match $deploy_sha" >&2
      exit 1
    fi
    echo "CHECKOUT_OK: HEAD=$deploy_sha"
  )
}

check_env_file_security() {
  local env_path=$1
  if [ ! -f "$env_path" ] || [ ! -s "$env_path" ]; then
    echo "ERROR: required env file missing or empty: $env_path" >&2
    exit 1
  fi
  local owner mode
  owner=$(stat -c '%u' "$env_path")
  mode=$(stat -c '%a' "$env_path")
  if [ "$owner" != "$(id -u)" ]; then
    echo "ERROR: env file $env_path is owned by UID $owner, expected $(id -u)" >&2
    exit 1
  fi
  if [ $(( 8#$mode & 8#077 )) -ne 0 ]; then
    echo "ERROR: env file $env_path has insecure mode $mode (expected 0600 or stricter)" >&2
    exit 1
  fi
}

check_disk_space() {
  local path=$1
  local min_kb=$2
  local avail_kb
  avail_kb=$(df -Pk "$path" | awk 'NR==2 {print $4}')
  if [ -z "$avail_kb" ] || [ "$avail_kb" -lt "$min_kb" ]; then
    echo "ERROR: insufficient free disk space at $path (${avail_kb:-0} KiB < ${min_kb} KiB)" >&2
    exit 1
  fi
}

cmd_preflight() {
  check_env_file_security "$ADMIN_ENV_FILE"

  local tmp_dir
  tmp_dir=$(make_private_tmp_dir)

  if ! run_compose config --format json > "$tmp_dir/config.json" 2> "$tmp_dir/config.err"; then
    echo "ERROR: docker compose config validation failed:" >&2
    cat "$tmp_dir/config.err" >&2
    exit 1
  fi

  # Deliberately do NOT run `test -r` on ADMIN_TLS_KEY / ADMIN_TLS_FULLCHAIN under the SSH user:
  # Certbot keys are root-owned and verified inside the Nginx candidate container via bind mount.
  python3 - "$tmp_dir/config.json" "$ADMIN_PROJECT_NAME" "$EXPECTED_EDGE_NETWORK" <<'PY'
import json, pathlib, re, subprocess, sys

cfg_path, proj, edge_net = sys.argv[1:4]
cfg = json.loads(pathlib.Path(cfg_path).read_text(encoding="utf-8"))

if cfg.get("name") != proj:
    raise SystemExit(f"ERROR: compose project name is {cfg.get('name')!r}, expected {proj!r}")

services = cfg.get("services") or {}
networks = cfg.get("networks") or {}
if "admin-web" not in services:
    raise SystemExit("ERROR: missing service 'admin-web' in merged compose config")

adm = services["admin-web"]
env = adm.get("environment") or {}
hostname = str(env.get("ADMIN_HOSTNAME") or "").strip()
if not hostname or not re.match(r"^[A-Za-z0-9.-]+$", hostname):
    raise SystemExit(f"ERROR: invalid or empty ADMIN_HOSTNAME: {hostname!r}")

https_port = str(env.get("ADMIN_HTTPS_PORT") or "").strip()
if not https_port.isdigit() or not (1 <= int(https_port) <= 65535):
    raise SystemExit(f"ERROR: invalid ADMIN_HTTPS_PORT: {https_port!r}")

mounts = {m.get("target"): m for m in (adm.get("volumes") or [])}
for target in (
    "/etc/nginx/templates/default.conf.template",
    "/etc/nginx/tls/fullchain.pem",
    "/etc/nginx/tls/privkey.pem",
):
    m = mounts.get(target)
    if not m or m.get("type") != "bind":
        raise SystemExit(f"ERROR: missing bind mount for {target}")
    src = str(m.get("source") or "").strip()
    if not src or not src.startswith("/"):
        raise SystemExit(f"ERROR: bind mount source for {target} must be a non-empty absolute path")
    if not m.get("read_only"):
        raise SystemExit(f"ERROR: bind mount for {target} must be read_only")

tmpl_src = pathlib.Path(mounts["/etc/nginx/templates/default.conf.template"]["source"])
if not tmpl_src.is_file():
    raise SystemExit(f"ERROR: Nginx template file missing in checkout: {tmpl_src}")

adm_nets = adm.get("networks") or {}
if "admin-edge" not in adm_nets:
    raise SystemExit("ERROR: admin-web must join network 'admin-edge'")
net_cfg = networks.get("admin-edge") or {}
if net_cfg.get("name") != edge_net:
    raise SystemExit(f"ERROR: admin-edge resolves to {net_cfg.get('name')!r}, expected {edge_net!r}")

desired_ports = set()
for p in adm.get("ports") or []:
    pub = str(p.get("published") or "").strip()
    hip = str(p.get("host_ip") or "0.0.0.0").strip() or "0.0.0.0"
    if pub:
        desired_ports.add((hip, pub, p.get("protocol") or "tcp"))

if not desired_ports:
    raise SystemExit("ERROR: admin-web defines zero published ports")

running_ids = subprocess.check_output(["docker", "ps", "-q"], text=True).split()
if running_ids:
    inspected = json.loads(subprocess.check_output(["docker", "inspect", *running_ids], text=True))
    for c in inspected:
        labels = (c.get("Config") or {}).get("Labels") or {}
        c_proj = labels.get("com.docker.compose.project") or ""
        c_svc = labels.get("com.docker.compose.service") or ""
        if c_proj == proj and c_svc == "admin-web":
            continue
        ports_map = ((c.get("NetworkSettings") or {}).get("Ports")) or {}
        for container_port, bindings in ports_map.items():
            protocol = container_port.rsplit("/", 1)[-1]
            for b in bindings or []:
                b_ip = b.get("HostIp") or "0.0.0.0"
                b_port = str(b.get("HostPort") or "")
                for d_ip, d_port, desired_protocol in desired_ports:
                    addresses_overlap = b_ip in ("0.0.0.0", "::", d_ip) or d_ip == "0.0.0.0"
                    if protocol == desired_protocol and b_port == d_port and addresses_overlap:
                        raise SystemExit(
                            f"ERROR: port {d_ip}:{d_port} is currently held by foreign container "
                            f"{c.get('Name')} ({c_proj or 'non-compose'}/{c_svc or 'unknown'})"
                        )
PY

  if ! docker network inspect "$EXPECTED_EDGE_NETWORK" >/dev/null 2>&1; then
    echo "ERROR: required shared Docker network does not exist: $EXPECTED_EDGE_NETWORK" >&2
    exit 1
  fi

  check_disk_space "$ADMIN_REPO_DIR" "$MIN_FREE_DISK_KB"
  local docker_root
  docker_root=$(docker info --format '{{.DockerRootDir}}' 2>/dev/null || echo "/var/lib/docker")
  if [ -d "$docker_root" ]; then
    check_disk_space "$docker_root" "$MIN_FREE_DISK_KB"
  fi

  echo "ADMIN_PREFLIGHT_OK: project=$ADMIN_PROJECT_NAME network=$EXPECTED_EDGE_NETWORK"
}

cmd_preserve_rollback() {
  local target_service="${TARGET_SERVICE:-admin-web}"
  local tag_prefix="${ROLLBACK_TAG_PREFIX:-uniclass-admin-prev}"
  local allow_missing="${ALLOW_NO_PREVIOUS_CONTAINER:-false}"

  local ids count
  ids=$(docker ps -aq \
    --filter "label=com.docker.compose.project=${ADMIN_PROJECT_NAME}" \
    --filter "label=com.docker.compose.service=${target_service}")
  count=$(printf '%s\n' "$ids" | sed '/^$/d' | wc -l | tr -d ' ')

  if [ "$count" -eq 0 ] && [ "$allow_missing" = "true" ]; then
    echo "PREV_CONTAINER_ID="
    echo "PREV_IMAGE_ID="
    echo "ROLLBACK_TAG="
    return 0
  fi
  if [ "$count" -ne 1 ]; then
    echo "ERROR: expected exactly 1 container for ${ADMIN_PROJECT_NAME}/${target_service}, found ${count}" >&2
    exit 1
  fi

  local cid img_id short_id tag
  cid=$(printf '%s\n' "$ids" | sed '/^$/d')
  img_id=$(docker inspect --format '{{.Image}}' "$cid")
  short_id=${img_id#sha256:}
  short_id=${short_id:0:12}
  tag="${tag_prefix}:${short_id}"

  docker tag "$img_id" "$tag"
  if [ "$(docker image inspect --format '{{.Id}}' "$tag")" != "$img_id" ]; then
    echo "ERROR: rollback tag $tag did not resolve to $img_id" >&2
    exit 1
  fi

  echo "PREV_CONTAINER_ID=$cid"
  echo "PREV_IMAGE_ID=$img_id"
  echo "ROLLBACK_TAG=$tag"
}

cmd_verify_nginx() {
  local tmp_dir
  tmp_dir=$(make_private_tmp_dir)

  run_compose config --format json > "$tmp_dir/config.json"

  # Keep default /docker-entrypoint.sh (no --entrypoint override, no --service-ports)
  # so 20-envsubst-on-templates.sh renders vps.conf.template and nginx validates the real TLS bind mounts.
  if ! run_compose run --rm -T --no-deps admin-web nginx -t </dev/null \
    > "$tmp_dir/nginx-t.out" 2> "$tmp_dir/nginx-t.err"; then
    echo "ERROR: candidate admin-web failed nginx -t:" >&2
    cat "$tmp_dir/nginx-t.out" "$tmp_dir/nginx-t.err" >&2
    exit 1
  fi

  if ! run_compose run --rm -T --no-deps admin-web nginx -T </dev/null \
    > "$tmp_dir/nginx-T.out" 2> "$tmp_dir/nginx-T.err"; then
    echo "ERROR: candidate admin-web failed nginx -T:" >&2
    cat "$tmp_dir/nginx-T.err" >&2
    exit 1
  fi

  python3 - "$tmp_dir/config.json" "$tmp_dir/nginx-T.out" <<'PY'
import json, pathlib, sys

cfg = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
rendered = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8", errors="replace")
hostname = cfg["services"]["admin-web"]["environment"]["ADMIN_HOSTNAME"]

required_snippets = [
    "listen 443 ssl;",
    f"server_name {hostname};",
    "ssl_certificate /etc/nginx/tls/fullchain.pem;",
    "ssl_certificate_key /etc/nginx/tls/privkey.pem;",
    "location ~ ^/api/v1(?:/|$)",
    "location ~ ^/ws(?:/|$)",
]
missing = [s for s in required_snippets if s not in rendered]
if missing:
    raise SystemExit(f"ERROR: rendered Nginx config missing expected directives: {missing}")
PY

  echo "NGINX_VERIFY_OK: rendered TLS 443 server, cert paths, /api/v1 and /ws proxies verified"
}

cmd_verify_https_web() {
  local url="${1:-${VERIFY_WEB_URL:-https://uniclass.indonesiacentral.cloudapp.azure.com/academics}}"
  local retries="${VERIFY_RETRIES:-15}"
  local delay_sec="${VERIFY_DELAY_SEC:-2}"
  local max_time="${VERIFY_MAX_TIME:-10}"

  local curl_extra=()
  [ -n "${VERIFY_CACERT:-}" ] && curl_extra+=(--cacert "$VERIFY_CACERT")
  [ -n "${VERIFY_RESOLVE:-}" ] && curl_extra+=(--resolve "$VERIFY_RESOLVE")

  local tmp_dir
  tmp_dir=$(make_private_tmp_dir)
  local attempt=1
  local last_diag="no attempt run"

  while [ "$attempt" -le "$retries" ]; do
    : > "$tmp_dir/body"
    : > "$tmp_dir/meta"
    local rc=0
    curl --silent --show-error --max-time "$max_time" \
      "${curl_extra[@]}" \
      -o "$tmp_dir/body" \
      -w '%{http_code}\n%{content_type}\n' \
      "$url" > "$tmp_dir/meta" 2> "$tmp_dir/err" || rc=$?

    if [ "$rc" -eq 0 ]; then
      if last_diag=$(python3 - "$tmp_dir/meta" "$tmp_dir/body" <<'PY'
import pathlib, sys

meta = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
status = meta[0].strip() if len(meta) > 0 else ""
ctype = meta[1].strip() if len(meta) > 1 else ""
body = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8", errors="replace")

if status != "200":
    print(f"expected HTTP 200, got {status}")
    raise SystemExit(1)
if "text/html" not in ctype.lower():
    print(f"expected text/html, got {ctype!r}")
    raise SystemExit(1)
if '<div id="root"' not in body and "<!doctype html" not in body.lower():
    print("HTML body missing SPA root marker")
    raise SystemExit(1)
print("HTTPS_WEB_OK: status=200 content-type=text/html")
PY
); then
        echo "$last_diag"
        return 0
      fi
    else
      last_diag="curl exit $rc: $(tr '\n' ' ' < "$tmp_dir/err")"
    fi
    if [ "$attempt" -lt "$retries" ] && [ "$delay_sec" -gt 0 ]; then
      sleep "$delay_sec"
    fi
    attempt=$((attempt + 1))
  done

  echo "ERROR: HTTPS web check failed after $retries attempt(s) against $url ($last_diag)" >&2
  exit 1
}

cmd_verify_https_api() {
  local url="${1:-${VERIFY_API_URL:-https://uniclass.indonesiacentral.cloudapp.azure.com/api/v1/home/summary}}"
  local retries="${VERIFY_RETRIES:-15}"
  local delay_sec="${VERIFY_DELAY_SEC:-3}"
  local max_time="${VERIFY_MAX_TIME:-10}"

  local curl_extra=()
  [ -n "${VERIFY_CACERT:-}" ] && curl_extra+=(--cacert "$VERIFY_CACERT")
  [ -n "${VERIFY_RESOLVE:-}" ] && curl_extra+=(--resolve "$VERIFY_RESOLVE")

  local tmp_dir
  tmp_dir=$(make_private_tmp_dir)
  local attempt=1
  local last_diag="no attempt run"

  while [ "$attempt" -le "$retries" ]; do
    : > "$tmp_dir/body"
    : > "$tmp_dir/meta"
    local rc=0
    curl --silent --show-error --max-time "$max_time" \
      "${curl_extra[@]}" \
      -o "$tmp_dir/body" \
      -w '%{http_code}\n%{content_type}\n' \
      "$url" > "$tmp_dir/meta" 2> "$tmp_dir/err" || rc=$?

    if [ "$rc" -eq 0 ]; then
      if last_diag=$(python3 - "$tmp_dir/meta" "$tmp_dir/body" <<'PY'
import json, pathlib, sys

meta = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
status = meta[0].strip() if len(meta) > 0 else ""
ctype = meta[1].strip() if len(meta) > 1 else ""
body_raw = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8", errors="replace")

media = ctype.split(";", 1)[0].strip().lower()
if status != "401":
    print(f"unexpected HTTP status {status} (content-type={ctype!r})")
    raise SystemExit(1)
if media != "application/json":
    print(f"HTTP 401 did not return application/json (got {ctype!r})")
    raise SystemExit(1)
try:
    payload = json.loads(body_raw)
except Exception as exc:
    print(f"HTTP 401 body is not valid JSON: {exc}")
    raise SystemExit(1)
if not isinstance(payload, dict):
    print(f"HTTP 401 JSON root is not an object (got {type(payload).__name__})")
    raise SystemExit(1)
if payload.get("success") is not False or payload.get("code") != 40100:
    print(f"HTTP 401 JSON did not match Spring contract (success={payload.get('success')!r}, code={payload.get('code')!r})")
    raise SystemExit(1)
print("HTTPS_API_OK: status=401 content-type=application/json success=false code=40100")
PY
); then
        echo "$last_diag"
        return 0
      fi
    else
      last_diag="curl exit $rc: $(tr '\n' ' ' < "$tmp_dir/err")"
    fi
    if [ "$attempt" -lt "$retries" ] && [ "$delay_sec" -gt 0 ]; then
      sleep "$delay_sec"
    fi
    attempt=$((attempt + 1))
  done

  echo "ERROR: HTTPS API check failed after $retries attempt(s) against $url ($last_diag)" >&2
  exit 1
}

subcmd=${1:-}
[ -n "$subcmd" ] || usage
shift

case "$subcmd" in
  checkout-sha)      cmd_checkout_sha "$@" ;;
  preflight)         cmd_preflight "$@" ;;
  preserve-rollback) cmd_preserve_rollback "$@" ;;
  verify-nginx)      cmd_verify_nginx "$@" ;;
  verify-https-web)  cmd_verify_https_web "$@" ;;
  verify-https-api)  cmd_verify_https_api "$@" ;;
  *)                 usage ;;
esac
