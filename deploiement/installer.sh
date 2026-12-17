#!/bin/bash
# L'installation du cockpit sur le VPS (lot 9), en root, une fois ; à relancer après une mise à jour qui change
# deploiement/ (mettre-a-jour.sh le signale). Chaque étape peut être rejouée : rien n'est fait deux fois.
#
#   1. vérifie la configuration (/etc/cockpit-couvrir/deploiement.conf) et les outils (node, pnpm, git, tailscale) ;
#   2. crée le compte système du cockpit, sans shell ni mot de passe, et ses dossiers (750) ;
#   3. clone le dépôt public sous ce compte, installe les dépendances et construit l'écran ;
#   4. copie les scripts, en root, dans /usr/local/lib/cockpit-couvrir : root n'exécute jamais un fichier que le compte
#      du cockpit peut modifier. Ils viennent d'une copie de root du commit installé, tirée du dépôt public par root :
#      jamais du clone du compte du cockpit, où root ne lance jamais git (les réglages de ce clone pourraient y faire
#      tourner une commande en root). Le commit est lu sous le compte du cockpit ; une modification locale de
#      deploiement/, un lien ou un fichier spécial dans la copie arrêtent l'installation ;
#   5. écrit les unités systemd à partir des modèles, puis active l'écran, le relevé quotidien et la copie du reçu.
#
# Usage : sudo bash deploiement/installer.sh [/etc/cockpit-couvrir/deploiement.conf]
set -euo pipefail
umask 022

CONF="${1:-/etc/cockpit-couvrir/deploiement.conf}"
BIBLIO=/usr/local/lib/cockpit-couvrir
MAISON=/var/lib/cockpit-couvrir
UNITES=/etc/systemd/system
# Le dossier de la copie du reçu de la sauvegarde : à root, lisible par le groupe du cockpit (copier-recu.sh).
RECU_COPIE=/var/lib/cockpit-couvrir-recu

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
# Les noms admis par l'écran, en plus de l'adresse tailnet (lancer-ecran.sh) : des noms séparés par des virgules, ou rien.
HOTES_ADMIS="${HOTES_ADMIS:-}"
if [ -n "$HOTES_ADMIS" ] && ! [[ $HOTES_ADMIS =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(,[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?)*$ ]]; then
  arreter "HOTES_ADMIS doit être une liste de noms séparés par des virgules, sans port ni espace."
fi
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
install -d -o root -g "$UTILISATEUR" -m 750 "$RECU_COPIE"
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
# Ceux du commit installé (pas ceux d'où ce script a été lancé), pris dans une copie de root du dépôt public : le clone
# du compte du cockpit n'en donne que le commit, lu sous ce compte.
if [ -n "$(sous_le_cockpit git -C "$CODE" status --porcelain -- deploiement/)" ]; then
  arreter "deploiement/ est modifié dans $CODE : rien n'est installé (l'annuler sous le compte du cockpit)."
fi
commit=$(sous_le_cockpit git -C "$CODE" rev-parse HEAD)
[[ $commit =~ ^[0-9a-f]{40}([0-9a-f]{24})?$ ]] || arreter "le commit installé est illisible."
COPIE_ROOT=$(mktemp -d)
trap 'rm -rf -- "$COPIE_ROOT"' EXIT
install -d -m 700 "$COPIE_ROOT/copie"
git clone --quiet --no-checkout -- "$DEPOT" "$COPIE_ROOT/depot" \
  || arreter "le dépôt public n'a pas pu être cloné par root."
git -C "$COPIE_ROOT/depot" cat-file -e "$commit^{commit}" 2>/dev/null \
  || arreter "le commit installé ($commit) n'est pas dans le dépôt public."
git -C "$COPIE_ROOT/depot" archive "$commit" deploiement | tar -x -C "$COPIE_ROOT/copie" --no-same-owner
SOURCE_DEPLOIEMENT="$COPIE_ROOT/copie/deploiement"
if [ -n "$(find "$SOURCE_DEPLOIEMENT" ! -type d ! -type f -print -quit)" ]; then
  arreter "la copie de deploiement/ contient un lien ou un fichier spécial : rien n'est installé."
fi

install -d -o root -g root -m 755 "$BIBLIO" "$BIBLIO/unites"
for script in lancer-ecran.sh copier-recu.sh mettre-a-jour.sh installer.sh; do
  install -o root -g root -m 755 "$SOURCE_DEPLOIEMENT/$script" "$BIBLIO/$script"
done
install -o root -g root -m 644 "$SOURCE_DEPLOIEMENT"/unites/* "$BIBLIO/unites/"

# --- 5. les unités systemd ----------------------------------------------------------------------------------------
for modele in "$BIBLIO"/unites/*; do
  sed -e "s|@UTILISATEUR_SAUVEGARDE@|$UTILISATEUR_SAUVEGARDE|g" \
    -e "s|@UTILISATEUR@|$UTILISATEUR|g" \
    -e "s|@CODE@|$CODE|g" \
    -e "s|@DONNEES@|$DONNEES|g" \
    -e "s|@PORT@|$PORT|g" \
    -e "s|@RECU_SOURCE@|$RECU_SOURCE|g" \
    -e "s|@RECU_COPIE@|$RECU_COPIE|g" \
    -e "s|@HOTES_ADMIS@|$HOTES_ADMIS|g" \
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
echo "  - le certificat racine de Supabase dans /etc/cockpit-couvrir/supabase-ca.crt (root, 644) et COCKPIT_APP_DB_CA"
echo "  - le premier relevé : systemctl start cockpit-couvrir-releve.service"
echo "  - l'écran : http://$(tailscale ip -4 | head -n 1):$PORT"
echo "  - l'ancienne copie du reçu, si elle existe, peut être supprimée : rm -f $DONNEES/recu-sauvegarde.txt"
