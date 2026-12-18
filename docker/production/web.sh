#!/bin/sh
set -eu

# Caddy binds the port in the site address. Compose publishes HTTPS_PORT.
host=${INVITATION_ORIGIN#https://}
host=${host%%:*}
expected="https://$host"
if [ "$HTTPS_PORT" != 443 ]; then
  expected="$expected:$HTTPS_PORT"
fi
if [ "$INVITATION_ORIGIN" != "$expected" ] ||
   ! printf '%s\n' "$host" | grep -Eq '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$'; then
  echo "INVITATION_ORIGIN must be a canonical HTTPS origin matching HTTPS_PORT" >&2
  exit 1
fi

case "$1" in
  serve)
    # IP-based local rehearsals have no www subdomain. Keep their alias local.
    case "$host" in
      127.0.0.1) export WWW_HOST=www.localhost ;;
      *) export WWW_HOST="www.$host" ;;
    esac
    exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
    ;;
  check) ;;
  *) exit 1 ;;
esac

# Connect locally but verify TLS and route using the guest-facing hostname.
request() {
  path=$1
  set -- --resolve "$host:$HTTPS_PORT:127.0.0.1"
  case "$host" in
    localhost|*.localhost|127.0.0.1)
      set -- "$@" --cacert /data/caddy/pki/authorities/local/root.crt ;;
  esac
  curl --silent --show-error --fail --max-time 4 --noproxy '*' "$@" "$INVITATION_ORIGIN$path"
}

page=$(request /)
printf '%s' "$page" | grep -q 'id="root"'
health=$(request /api/health)
printf '%s' "$health" | grep -q '"db":"connected"'
