#!/bin/bash
# La copie du reçu de la sauvegarde pour le cockpit (unités cockpit-couvrir-recu.service et, avant chaque relevé,
# cockpit-couvrir-releve.service), installée par installer.sh, lancée en root. Le reçu appartient à la chaîne de
# sauvegarde, dans un dossier que le cockpit ne lit pas : il n'en change rien. Il est lu sous l'utilisateur de la
# sauvegarde (jamais en root : un lien posé à la place du reçu ne donne accès qu'à ce que cet utilisateur lit déjà),
# 4 Kio au plus, puis la copie prend la place de la précédente d'un coup, en 640, au groupe du cockpit.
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

provisoire=$(mktemp "$COPIE.XXXXXX")
trap 'rm -f "$provisoire"' EXIT

if ! "$RUNUSER" -u "$UTILISATEUR_SAUVEGARDE" -- head -c $((MAX + 1)) -- "$SOURCE" >"$provisoire"; then
  echo "copier-recu : le reçu de la sauvegarde est illisible ; la copie précédente reste." >&2
  exit 1
fi
if (($(wc -c <"$provisoire") > MAX)); then
  echo "copier-recu : le reçu dépasse $MAX octets ; la copie précédente reste." >&2
  exit 1
fi
"$CHGRP" "$GROUPE" "$provisoire"
chmod 640 "$provisoire"
mv -f "$provisoire" "$COPIE"
trap - EXIT
