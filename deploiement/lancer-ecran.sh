#!/bin/bash
# Le lanceur de l'écran du cockpit (unité cockpit-couvrir.service), installé par installer.sh. Il lit l'adresse tailnet
# du VPS, attend qu'elle existe (Tailscale peut monter après le démarrage, 60 s au plus), refuse toute adresse hors de
# la plage du tailnet (100.64.0.0/10), puis lance Next.js sur cette adresse seule : jamais sur toutes les adresses,
# jamais sur une adresse publique. L'adresse n'est écrite nulle part : elle se lit à chaque démarrage.
#
# Usage : lancer-ecran.sh <port>   (dans le dossier du code)
# Les variables COCKPIT_TAILSCALE, COCKPIT_NEXT et COCKPIT_ATTENTE ne servent qu'aux tests.
set -euo pipefail

PORT="${1:-}"
TAILSCALE="${COCKPIT_TAILSCALE:-tailscale}"
NEXT="${COCKPIT_NEXT:-node_modules/.bin/next}"
ATTENTE="${COCKPIT_ATTENTE:-60}"

refuser() {
  echo "lancer-ecran : $1 : l'écran ne démarre pas." >&2
  exit 1
}

if ! [[ $PORT =~ ^[0-9]{4,5}$ ]] || ((PORT < 1024 || PORT > 65535)); then
  refuser "port invalide (« $PORT »)"
fi

# Une adresse IPv4 de la plage du tailnet, 100.64.0.0/10.
dans_le_tailnet() {
  [[ $1 =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})$ ]] || return 1
  local a=${BASH_REMATCH[1]} b=${BASH_REMATCH[2]} c=${BASH_REMATCH[3]} d=${BASH_REMATCH[4]}
  ((10#$a == 100 && 10#$b >= 64 && 10#$b <= 127 && 10#$c <= 255 && 10#$d <= 255))
}

adresse=""
for ((i = 0; i < ATTENTE; i++)); do
  adresse=$("$TAILSCALE" ip -4 2>/dev/null | head -n 1 || true)
  [ -n "$adresse" ] && break
  sleep 1
done

dans_le_tailnet "$adresse" || refuser "adresse tailnet introuvable ou hors de 100.64.0.0/10 (« $adresse »)"
exec "$NEXT" start -H "$adresse" -p "$PORT"
