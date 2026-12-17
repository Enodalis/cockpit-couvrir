#!/bin/bash
# La mise à jour du cockpit sur le VPS (lot 9), en root : la dernière version de main, ses dépendances, sa build, puis
# le redémarrage de l'écran. Installée par installer.sh dans /usr/local/lib/cockpit-couvrir (root) : on lance cette
# copie-là, jamais celle du clone, que le compte du cockpit peut modifier.
#
#   - git, pnpm et la build tournent sous le compte du cockpit, jamais en root ;
#   - l'écran est arrêté pendant la build (une ou deux minutes) : il ne sert jamais une build à moitié écrite ;
#   - si une étape échoue, la version d'avant est reconstruite et relancée ;
#   - les migrations de la base s'appliquent seules, à la première ouverture ;
#   - si deploiement/ a changé, les scripts et les unités installés ne bougent pas : le script le dit, et l'on relance
#     la copie installée d'installer.sh après avoir lu le diff.
#
# Usage : sudo /usr/local/lib/cockpit-couvrir/mettre-a-jour.sh [/etc/cockpit-couvrir/deploiement.conf]
set -euo pipefail

CONF="${1:-/etc/cockpit-couvrir/deploiement.conf}"
MAISON=/var/lib/cockpit-couvrir

arreter() {
  echo "mettre-a-jour : $1" >&2
  exit 1
}

[ "$(id -u)" = 0 ] || arreter "à lancer en root (sudo)."
[ "$(stat -c %U "$CONF")" = root ] || arreter "$CONF doit appartenir à root."
# shellcheck source=/dev/null
source "$CONF"
[ -n "${NODE_DOSSIER:-}" ] || arreter "NODE_DOSSIER est vide dans $CONF (README.md, « Node 24 et pnpm »)."
# Le Node du cockpit, à lui seul : jamais celui du système.
CHEMIN="$NODE_DOSSIER/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

sous_le_cockpit() {
  runuser -u "$UTILISATEUR" -- env PATH="$CHEMIN" HOME="$MAISON" NEXT_TELEMETRY_DISABLED=1 "$@"
}
construire() {
  sous_le_cockpit bash -c 'cd "$1" && pnpm install --frozen-lockfile && pnpm build' _ "$CODE"
}

avant=$(sous_le_cockpit git -C "$CODE" rev-parse HEAD)
sous_le_cockpit git -C "$CODE" fetch origin main
sous_le_cockpit git -C "$CODE" merge --ff-only origin/main
apres=$(sous_le_cockpit git -C "$CODE" rev-parse HEAD)
if [ "$avant" = "$apres" ]; then
  echo "Déjà à jour ($apres)."
  exit 0
fi

systemctl stop cockpit-couvrir.service
if ! construire; then
  echo "mettre-a-jour : la build de $apres a échoué ; retour à $avant." >&2
  sous_le_cockpit git -C "$CODE" reset --hard "$avant"
  construire
  systemctl start cockpit-couvrir.service
  exit 1
fi
systemctl start cockpit-couvrir.service

# L'écran répond-il sur l'adresse tailnet ? (30 s au plus). `/` redirige vers une section (lot 12) : on suit.
adresse="http://$(tailscale ip -4 | head -n 1):$PORT/"
for ((i = 0; i < 30; i++)); do
  code=$(curl -s -L -o /dev/null -w '%{http_code}' --max-time 4 "$adresse" || true)
  [ "$code" = 200 ] && break
  sleep 1
done
[ "$code" = 200 ] || arreter "l'écran ne répond pas sur $adresse (journalctl -u cockpit-couvrir.service)."

echo "À jour : $avant → $apres ; l'écran répond sur $adresse."
if ! sous_le_cockpit git -C "$CODE" diff --quiet "$avant" "$apres" -- deploiement/; then
  echo "deploiement/ a changé : lire « git -C $CODE diff $avant $apres -- deploiement/ », puis relancer" \
    "« sudo bash /usr/local/lib/cockpit-couvrir/installer.sh » (deux fois si installer.sh lui-même a changé)."
fi
