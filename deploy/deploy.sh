#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
source ./deploy.env

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$UID}"
config="$HOME/.config/mysite"
env_file="$config/mysite.env"
units="$HOME/.config/containers/systemd"
previous="$(mktemp -d)"
trap 'rm -rf "$previous"' EXIT

install_from() {
  cp "$1"/mysite* "$units/" && cp "$1/origin.env" "$config/"
}

start_healthy() {
  systemctl --user daemon-reload || return 1
  systemctl --user reset-failed mysite.service 2>/dev/null || true
  systemctl --user restart mysite.service || return 1
  for _ in $(seq 1 30); do
    if podman healthcheck run mysite >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  return 1
}

if [[ "$(loginctl show-user "$(id -un)" --property=Linger --value 2>/dev/null)" != yes ]]; then
  echo "::error::The site would stop when this user logs out. Run this on the server: sudo loginctl enable-linger $(id -un)"
  exit 1
fi

mkdir -p "$config" "$units"
if [[ ! -f "$env_file" ]]; then
  if podman volume exists mysite-data; then
    echo "::error::$env_file is missing but the site already has data. Restore the file from your saved copy."
    exit 1
  fi
  auth_secret="$(openssl rand -base64 32)"
  setup_token="$(openssl rand -hex 16)"
  printf 'BETTER_AUTH_SECRET=%s\nSETUP_TOKEN=%s\n' "$auth_secret" "$setup_token" >"$env_file"
  echo "Created $env_file. Save a copy of it in your password manager."
  echo "Read the setup code for /admin/setup on the server with: grep SETUP_TOKEN $env_file"
fi

podman login ghcr.io -u "$REGISTRY_USER" --password-stdin --authfile "$PWD/auth.json" <registry-token
podman pull --authfile "$PWD/auth.json" "$IMAGE:$TAG"

touch "$config/origin.env"
cp "$units"/mysite* "$config/origin.env" "$previous/" 2>/dev/null || true
previous_image="$(podman image inspect -f '{{.Id}}' "$IMAGE:latest" 2>/dev/null || true)"

podman tag "$IMAGE:$TAG" "$IMAGE:latest"
podman untag "$IMAGE:$TAG" "$IMAGE:$TAG"
echo "ORIGIN=$SITE_ORIGIN" >quadlet/origin.env

started="$(date '+%F %T')"
if install_from quadlet && start_healthy; then
  podman image prune -f || true
  echo "Deployed $TAG."
  exit 0
fi

echo "::error::The new version did not become healthy."
echo "Health check result:"
podman healthcheck run mysite || true
podman inspect -f '{{json .State}}' mysite || true
echo "Logs from this attempt:"
journalctl --user -u mysite.service --since "$started" -n 50 --no-pager || true
if [[ -n "$previous_image" && -f "$previous/mysite.container" ]]; then
  podman tag "$previous_image" "$IMAGE:latest"
  if install_from "$previous" && start_healthy; then
    echo "The previous version is back in place and running."
  else
    echo "::error::The previous version did not start either: the site is down."
  fi
fi
exit 1
