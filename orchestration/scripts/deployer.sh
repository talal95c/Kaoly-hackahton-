#!/usr/bin/env bash
# Déploie le dossier courant sur Railway (projet radar / service radar), puis vérifie /api/sante.
# Usage (depuis la racine du dépôt) : bash orchestration/scripts/deployer.sh
set -uo pipefail
export PATH="$HOME/.npm-global/bin:$PATH"
set -a; . "$HOME/.radar.env"; set +a
command -v railway >/dev/null || { echo "CLI railway absente : npm i -g @railway/cli (prefix ~/.npm-global)"; exit 2; }

PROJET="da9f7b21-d7ce-42fa-8f60-e2cc5a5d0e33"
ENVIR="87ad78dd-3f59-4ad2-ac32-b22d534da05e"
SERVICE="radar"
URL="${RADAR_URL:-https://radar-production-6553515a.up.railway.app}"
MSG="${1:-deploiement $(date +%H:%M:%S)}"

echo ">> railway up (build + déploiement, attend la fin du build)"
t0=$(date +%s)
railway up --ci --project "$PROJET" --environment "$ENVIR" --service "$SERVICE" --message "$MSG" 2>&1 \
  | grep -v -i -E "deprecat|config migrate|Existing files keep"
rc=${PIPESTATUS[0]}
echo ">> railway up terminé (code $rc) en $(( $(date +%s) - t0 )) s"
[ "$rc" -ne 0 ] && { echo "ECHEC du build/déploiement ; logs : railway logs --service $SERVICE --lines 100"; exit "$rc"; }

echo ">> attente du statut SUCCESS du déploiement (max 5 min)"
for i in $(seq 1 60); do
  st=$(railway deployment list --service "$SERVICE" --project "$PROJET" --environment "$ENVIR" --json 2>/dev/null \
       | python3 -c 'import sys,json
d=json.load(sys.stdin); d=d if isinstance(d,list) else d.get("deployments",[])
print(d[0].get("status","?") if d else "?")' 2>/dev/null)
  echo "   statut: ${st:-?}"
  case "$st" in SUCCESS) break;; FAILED|CRASHED|REMOVED) echo "Déploiement $st"; railway logs --service "$SERVICE" --project "$PROJET" --environment "$ENVIR" --lines 60 2>&1 | tail -60; exit 1;; esac
  sleep 5
done

echo ">> curl $URL/api/sante"
out=$(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 30 "$URL/api/sante")
echo "HTTP ${out% *} en ${out#* } s"
[ "${out% *}" = "200" ] && echo "OK" || { echo "SANTE KO"; exit 1; }
