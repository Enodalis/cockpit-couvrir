#!/bin/bash
# L'installation du cockpit sur le VPS (lot 9), en root, une fois ; à relancer après une mise à jour qui change
# deploiement/ (mettre-a-jour.sh le signale). Chaque étape peut être rejouée : rien n'est fait deux fois.
#
#   1. vérifie la configuration (/etc/cockpit-couvrir/deploiement.conf) et les outils (node, pnpm, git, tailscale) ;
#   2. crée le compte système du cockpit, sans shell ni mot de passe, et ses dossiers (750) ;
#   3. clone le dépôt public sous ce compte, installe les dépendances et construit l'écran ;
#   4. copie les scripts, en root, dans /usr/local/lib/cockpit-couvrir : root n'exécute jamais un fichier que le compte
#      du cockpit peut modifier ;
#   5. écrit les unités systemd à partir des modèles, puis active l'écran, le relevé quotidien et la copie du reçu.
#
# Usage : sudo bash deploiement/installer.sh [/etc/cockpit-couvrir/deploiement.conf]
set -euo pipefail
umask 022

CONF="${1:-/etc/cockpit-couvrir/deploiement.conf}"
BIBLIO=/usr/local/lib/cockpit-couvrir
MAISON=/var/lib/cockpit-couvrir
UNITES=/etc/systemd/system

arreter() {
  echo "installer : $1" >&2
  exit 1
}

[ "$(id -u)" = 0 ] || arreter "à lancer en root (sudo)."
[ -f "$CONF" ] || arreter "configuration absente : $CONF (modèle : deploiement/deploiement.conf.exemple)."
[ "$(stat -c %U "$CONF")" = root ] || arreter "$CONF doit appartenir à root."
case "$(stat -c %A "$CONF")" in ?????w???? | ????????w?) arreter "$CONF ne doit être modifiable que par root." ;; esac
# shellcheck source=/dev/null
source "$CONF"

# --- 1. la configuration et les outils ----------------------------------------------------------------------------
for variable in DEPOT UTILISATEUR CODE DONNEES PORT RECU_SOURCE UTILISATEUR_SAUVEGARDE NODE_DOSSIER; do
  [ -n "${!variable:-}" ] || arreter "$variable est vide dans $CONF."
  if printf '%s' "${!variable}" | grep -q '[[:space:]|@"\\]'; then arreter "$variable contient un caractère refusé."; fi
done
[[ $DEPOT =~ ^https:// ]] || arreter "DEPOT doit être l'adresse https du dépôt."
[[ $UTILISATEUR =~ ^[a-z_][a-z0-9_-]{0,30}$ ]] || arreter "UTILISATEUR n'est pas un nom de compte."
[[ $PORT =~ ^[0-9]{4,5}$ ]] && ((PORT >= 1024 && PORT <= 65535)) || arreter "PORT doit être un port de 1024 à 65535."
for chemin in "$CODE" "$DONNEES" "$RECU_SOURCE" "$NODE_DOSSIER"; do
  [[ $chemin == /* ]] || arreter "$chemin n'est pas un chemin absolu."
done
case "$DONNEES/" in "$CODE"/*) arreter "DONNEES ne doit pas être dans CODE (git les toucherait)." ;; esac
id "$UTILISATEUR_SAUVEGARDE" >/dev/null 2>&1 || arreter "l'utilisateur de la sauvegarde $UTILISATEUR_SAUVEGARDE n'existe pas."

for outil in git tailscale runuser systemctl; do
  command -v "$outil" >/dev/null || arreter "$outil est introuvable (README.md, « Avant l'installation »)."
done
# Le Node du cockpit, à lui seul : jamais celui du système (README.md, « Node 24 et pnpm »).
majeure=$("$NODE_DOSSIER/bin/node" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
((majeure >= 24)) || arreter "NODE_DOSSIER doit contenir Node 24 ou plus ($NODE_DOSSIER/bin/node)."
PNPM="$NODE_DOSSIER/bin/pnpm"
[ -x "$PNPM" ] || arreter "pnpm est introuvable dans $NODE_DOSSIER/bin (README.md, « Node 24 et pnpm »)."
CHEMIN="$NODE_DOSSIER/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
tailscale ip -4 >/dev/null 2>&1 || arreter "le VPS n'a pas d'adresse tailnet (tailscale status)."

# --- 2. le compte et les dossiers ---------------------------------------------------------------------------------
if ! id "$UTILISATEUR" >/dev/null 2>&1; then
  useradd --system --user-group --home-dir "$MAISON" --no-create-home --shell /usr/sbin/nologin "$UTILISATEUR"
fi
install -d -o "$UTILISATEUR" -g "$UTILISATEUR" -m 750 "$MAISON" "$DONNEES"
[ -d "$CODE" ] || install -d -o "$UTILISATEUR" -g "$UTILISATEUR" -m 750 "$CODE"

sous_le_cockpit() {
  runuser -u "$UTILISATEUR" -- env PATH="$CHEMIN" HOME="$MAISON" NEXT_TELEMETRY_DISABLED=1 "$@"
}

# --- 3. le code, ses dépendances et la build ----------------------------------------------------------------------
if [ ! -d "$CODE/.git" ]; then
  sous_le_cockpit git clone --branch main "$DEPOT" "$CODE"
fi
sous_le_cockpit bash -c 'cd "$1" && pnpm install --frozen-lockfile && pnpm build' _ "$CODE"

# --- 4. les scripts, en root --------------------------------------------------------------------------------------
# Ceux du clone, qui est la version installée ; pas ceux d'où ce script a été lancé.
install -d -o root -g root -m 755 "$BIBLIO" "$BIBLIO/unites"
for script in lancer-ecran.sh copier-recu.sh mettre-a-jour.sh installer.sh; do
  install -o root -g root -m 755 "$CODE/deploiement/$script" "$BIBLIO/$script"
done
install -o root -g root -m 644 "$CODE"/deploiement/unites/* "$BIBLIO/unites/"

# --- 5. les unités systemd ----------------------------------------------------------------------------------------
for modele in "$BIBLIO"/unites/*; do
  sed -e "s|@UTILISATEUR_SAUVEGARDE@|$UTILISATEUR_SAUVEGARDE|g" \
    -e "s|@UTILISATEUR@|$UTILISATEUR|g" \
    -e "s|@CODE@|$CODE|g" \
    -e "s|@DONNEES@|$DONNEES|g" \
    -e "s|@PORT@|$PORT|g" \
    -e "s|@RECU_SOURCE@|$RECU_SOURCE|g" \
    -e "s|@BIBLIO@|$BIBLIO|g" \
    -e "s|@MAISON@|$MAISON|g" \
    -e "s|@PNPM@|$PNPM|g" \
    -e "s|@CHEMIN@|$CHEMIN|g" \
    "$modele" >"$UNITES/$(basename "$modele")"
  chmod 644 "$UNITES/$(basename "$modele")"
  if grep -n '@[A-Z_]*@' "$UNITES/$(basename "$modele")"; then
    arreter "une valeur n'a pas été remplacée dans $(basename "$modele")."
  fi
done
systemctl daemon-reload
for unite in "$UNITES"/cockpit-couvrir*; do
  systemd-analyze verify "$unite" || echo "installer : systemd-analyze signale un écart dans $unite (à lire)." >&2
done

systemctl enable --now cockpit-couvrir-recu.path cockpit-couvrir-releve.timer
systemctl start cockpit-couvrir-recu.service || echo "installer : le reçu n'a pas pu être copié (il viendra au prochain tirage)." >&2
systemctl enable cockpit-couvrir.service
systemctl restart cockpit-couvrir.service

echo
echo "Installé. Il reste (README.md, « Les gestes ») :"
echo "  - poser le secret dans $CODE/.env.local (600), puis : systemctl restart cockpit-couvrir.service"
echo "  - le premier relevé : systemctl start cockpit-couvrir-releve.service"
echo "  - l'écran : http://$(tailscale ip -4 | head -n 1):$PORT"
