#!/bin/bash
# La copie du reçu de la sauvegarde pour le cockpit (unité cockpit-couvrir-recu.service, lancée à chaque nouveau reçu
# et avant chaque relevé), installée par installer.sh, lancée en root. Le reçu appartient à la chaîne de sauvegarde,
# dans un dossier que le cockpit ne lit pas : il n'en change rien.
#
#   - le reçu est lu sous l'utilisateur de la sauvegarde, jamais en root (un lien posé à la place du reçu ne donne
#     accès qu'à ce que cet utilisateur lit déjà), sous un délai de 10 s (un tube nommé ne bloque pas), 4 Kio au plus ;
#     ce qui n'est pas un fichier ordinaire est refusé ;
#   - la copie s'écrit dans un dossier qui appartient à root (RECU_COPIE, 750 root:<groupe du cockpit>, créé par
#     installer.sh), jamais dans un dossier du compte du cockpit : ce compte ne peut pas y poser de lien à la place du
#     fichier provisoire, que root modifie ensuite (chgrp, chmod). Le dossier est refusé s'il est un lien, s'il
#     n'appartient pas à celui qui lance le script, ou si un autre compte peut y écrire ;
#   - la copie prend la place de la précédente d'un coup (mv), en 640, au groupe du cockpit.
#
# Usage : copier-recu.sh <reçu> <utilisateur de la sauvegarde> <copie> <groupe du cockpit>
# Les variables COCKPIT_RUNUSER et COCKPIT_CHGRP ne servent qu'aux tests.
set -euo pipefail
umask 077

SOURCE="${1:?le reçu de la sauvegarde}"
UTILISATEUR_SAUVEGARDE="${2:?utilisateur de la sauvegarde}"
COPIE="${3:?la copie du reçu}"
GROUPE="${4:?le groupe du cockpit}"
RUNUSER="${COCKPIT_RUNUSER:-runuser}"
CHGRP="${COCKPIT_CHGRP:-chgrp}"
MAX=4096

refuser() {
  echo "copier-recu : $1 ; la copie précédente reste." >&2
  exit 1
}

DOSSIER=$(dirname -- "$COPIE")
[ -d "$DOSSIER" ] && [ ! -L "$DOSSIER" ] || refuser "le dossier de la copie est absent, ou c'est un lien"
[ -O "$DOSSIER" ] || refuser "le dossier de la copie n'appartient pas à $(id -un)"
case "$(stat -c %A -- "$DOSSIER")" in ?????w???? | ????????w?) refuser "le dossier de la copie est modifiable par un autre compte" ;; esac

# Sous l'utilisateur de la sauvegarde : un fichier ordinaire, pas un lien (test -f suit les liens, test -h non).
if ! timeout 10 "$RUNUSER" -u "$UTILISATEUR_SAUVEGARDE" -- test -f "$SOURCE" -a ! -h "$SOURCE"; then
  refuser "le reçu de la sauvegarde est absent, ou n'est pas un fichier ordinaire"
fi

provisoire=$(mktemp -- "$DOSSIER/.recu.XXXXXX")
trap 'rm -f -- "$provisoire"' EXIT

if ! timeout 10 "$RUNUSER" -u "$UTILISATEUR_SAUVEGARDE" -- head -c $((MAX + 1)) -- "$SOURCE" >"$provisoire"; then
  refuser "le reçu de la sauvegarde est illisible"
fi
if (($(wc -c <"$provisoire") > MAX)); then
  refuser "le reçu dépasse $MAX octets"
fi
"$CHGRP" "$GROUPE" "$provisoire"
chmod 640 "$provisoire"
mv -f -- "$provisoire" "$COPIE"
trap - EXIT
