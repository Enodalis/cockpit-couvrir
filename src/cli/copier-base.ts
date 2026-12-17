// pnpm base:copier : écrit une copie cohérente de la base du cockpit dans COCKPIT_COPIE_DB (lot 9), et répond en JSON.
// Sur le VPS, l'unité du relevé la lance après chaque relevé réussi : l'archive hebdomadaire emporte une copie qui
// n'est jamais prise au milieu d'une écriture. Sans COCKPIT_COPIE_DB, elle ne fait rien et le dit.

import { copierLaBase } from "@/services/container";

copierLaBase().then(
  (copie) => {
    process.stdout.write(`${JSON.stringify(copie ? { copie: copie.vers } : { copie: null, raison: "COCKPIT_COPIE_DB absente" })}\n`);
    process.exit(0);
  },
  (erreur: unknown) => {
    process.stderr.write(`${JSON.stringify({ erreur: erreur instanceof Error ? erreur.message : String(erreur) })}\n`);
    process.exit(1);
  },
);
