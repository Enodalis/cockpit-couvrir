// pnpm releve:historique : écrit 90 jours de relevés tirés du jeu fictif dans la base de COCKPIT_DB_URL (par défaut
// data/cockpit.db), qui doit être vide, et répond en JSON. Pour la démonstration et la vérification visuelle de
// l'évolution ; jamais sur les vraies sources.

import { getServiceHistoriqueFictif } from "@/services/container";
import { lancerReleve } from "./commande-releve";

lancerReleve(
  { relever: async () => (await getServiceHistoriqueFictif()).remplir() },
  (texte) => process.stdout.write(texte),
  (texte) => process.stderr.write(texte),
).then((code) => process.exit(code));
