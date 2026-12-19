#!/bin/zsh
# Build the web demo and publish it on macmini-server behind the echomap tunnel.
set -euo pipefail

repo=${0:A:h:h}
host=kutluhan@macmini-server
dir=/srv/data/apps/echomap
site=https://echomap.kutluhangil.dev
[[ -f $repo/deploy/tunnel.env ]] || { echo "deploy/tunnel.env missing" >&2; exit 1; }

cd "$repo"
grep -qs '^EXPO_PUBLIC_MAPBOX_TOKEN=.' .env || echo "warning: no Mapbox token in .env, the web map will show its fallback" >&2

npm ci --no-audit --no-fund
npx patch-package
npm run typecheck
npm run build:web

ssh $host "mkdir -p $dir/site"
rsync -az --delete "$repo/dist/" "$host:$dir/site/"
scp -q "$repo/deploy/nginx.conf" "$host:$dir/nginx.conf"
scp -q "$repo/deploy/headers.conf" "$host:$dir/headers.conf"

docker --context macmini compose -f "$repo/deploy/compose.yaml" up -d
docker --context macmini compose -f "$repo/deploy/compose.yaml" exec -T site nginx -s reload

for i in {1..20}; do
  if curl -fsS --max-time 5 "$site/health" >/dev/null 2>&1; then
    echo "live: $site"
    exit 0
  fi
  sleep 3
done
echo "health check failed" >&2
exit 1
