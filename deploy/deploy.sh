#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
source ./deploy.env

XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
export XDG_RUNTIME_DIR
config="$HOME/.config/mysite"
env_file="$config/mysite.env"
units="$HOME/.config/containers/systemd"
quadlet=/usr/lib/systemd/user-generators/podman-user-generator
previous="$(mktemp -d)"
trap 'rm -rf "$previous"' EXIT

fail() {
  echo "::error::$*"
  exit 1
}

install_from() {
  cp "$1"/quadlet/* "$units/" || return 1
  if [[ -f "$1/origin.env" ]]; then
    cp "$1/origin.env" "$config/" || return 1
  fi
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

generated="$(QUADLET_UNIT_DIRS="$PWD/quadlet" "$quadlet" -dryrun -user)" ||
  fail "The Quadlet units are invalid."
[[ "$generated" == *"---mysite.service---"* ]] ||
  fail "The Quadlet units don't produce mysite.service."

mkdir -p "$config" "$units"
if [[ ! -f "$env_file" ]]; then
  if podman volume exists mysite-data; then
    fail "$env_file is missing but the site already has data. Restore the file from your saved copy."
  fi
  auth_secret="$(openssl rand -base64 32)"
  setup_token="$(openssl rand -hex 16)"
  printf 'BETTER_AUTH_SECRET=%s\nSETUP_TOKEN=%s\n' "$auth_secret" "$setup_token" >"$env_file"
  echo "Created $env_file. Save a copy of it in your password manager."
fi
grep -q '^BETTER_AUTH_SECRET=.' "$env_file" || fail "BETTER_AUTH_SECRET is empty in $env_file."

podman login ghcr.io -u "$REGISTRY_USER" --password-stdin --authfile "$PWD/auth.json" <registry-token
podman pull --authfile "$PWD/auth.json" "$IMAGE:$TAG"

mkdir "$previous/quadlet"
previous_image="$(podman image inspect -f '{{.Id}}' "$IMAGE:latest" 2>/dev/null || true)"
for unit in quadlet/*; do
  if [[ -f "$units/${unit##*/}" ]]; then
    cp "$units/${unit##*/}" "$previous/quadlet/"
  fi
done
if [[ -f "$config/origin.env" ]]; then
  cp "$config/origin.env" "$previous/"
fi

podman tag "$IMAGE:$TAG" "$IMAGE:latest"
podman untag "$IMAGE:$TAG" "$IMAGE:$TAG"
printf 'ORIGIN=%s\n' "$SITE_ORIGIN" >origin.env

if install_from . && start_healthy; then
  podman image prune -f || true
  echo "Deployed $TAG."
  if grep -q '^SETUP_TOKEN=.' "$env_file"; then
    echo "No admin account yet? Read the setup code on the server with: grep SETUP_TOKEN $env_file"
  fi
  exit 0
fi

echo "::error::The new version did not become healthy."
journalctl --user -u mysite.service -n 50 --no-pager || true
if [[ -n "$previous_image" && -f "$previous/quadlet/mysite.container" ]]; then
  podman tag "$previous_image" "$IMAGE:latest"
  if install_from "$previous" && start_healthy; then
    echo "The previous version is back in place and running."
  else
    echo "::error::The previous version did not start either: the site is down."
  fi
fi
exit 1
