// pnpm base:copier : écrit une copie cohérente de la base du cockpit dans COCKPIT_COPIE_DB (lot 9), et répond en JSON.
// Sur le VPS, l'unité du relevé la lance après chaque relevé réussi : l'archive hebdomadaire emporte une copie qui
// n'est jamais prise au milieu d'une écriture. Sans COCKPIT_COPIE_DB, elle ne fait rien et le dit. Un échec sort en
// phrase fixe avec son code (commande-copie.ts).

import { copierLaBase } from "@/services/container";
import { lancerCopie } from "./commande-copie";

lancerCopie(
  copierLaBase,
  (texte) => process.stdout.write(texte),
  (texte) => process.stderr.write(texte),
).then((code) => process.exit(code));
