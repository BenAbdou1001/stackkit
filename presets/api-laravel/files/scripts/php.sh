#!/bin/sh
# Runs a PHP command in the app folder: with the host's PHP when there is one, else in the project's image.
set -e
app="$(cd "$(dirname "$0")/.." && pwd)"
cd "$app"
if command -v php >/dev/null 2>&1; then exec "$@"; fi

image={{name}}-php
docker image inspect "$image" >/dev/null 2>&1 || docker build -q -t "$image" -f scripts/php.Dockerfile scripts >/dev/null
# host paths do not exist inside the container
for arg in "$@"; do set -- "$@" "${arg#"$app"/}"; shift; done
exec docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e DB_HOST="${DB_HOST:-host.docker.internal}" \
  --add-host=host.docker.internal:host-gateway -v "$app:/app" -w /app "$image" "$@"
