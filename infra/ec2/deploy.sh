#!/bin/bash
# /opt/afrinex/deploy.sh <tag> | current — appelé par le document SSM « Afrinex-Deploy ».
# 1. app.env régénéré depuis le secret Secrets Manager afrinex/prod/app (JSON, rempli dans la console AWS).
# 2. Image tirée d'ECR, conteneur recréé, santé vérifiée depuis le conteneur.
set -euo pipefail
cd /opt/afrinex
REGION=eu-north-1
REGISTRY=513051133630.dkr.ecr.$REGION.amazonaws.com
REPO=$REGISTRY/afrinex/web
TAG="$1"; [ "$TAG" = current ] && TAG="$(cat .current-tag)"
[[ "$TAG" =~ ^[a-f0-9]{7,40}$ ]] || { echo "Tag invalide : $TAG"; exit 2; }

aws secretsmanager get-secret-value --region $REGION --secret-id afrinex/prod/app \
  --query SecretString --output text | node /opt/onecollect/secret-to-dotenv.mjs > app.env.tmp
chmod 400 app.env.tmp && mv -f app.env.tmp app.env

aws ecr get-login-password --region $REGION | docker login -u AWS --password-stdin $REGISTRY >/dev/null
docker pull -q "$REPO:$TAG"
export AFRINEX_IMAGE="$REPO:$TAG"
docker compose up -d --force-recreate web

for i in $(seq 1 36); do
  if docker exec afrinex-web node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "$TAG" > .current-tag
    docker image prune -af --filter "until=168h" >/dev/null || true
    echo "Deployed $TAG"; exit 0
  fi
  sleep 5
done
echo "Health check failed for $TAG"; docker logs --tail 80 afrinex-web; exit 1
