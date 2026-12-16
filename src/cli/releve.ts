// pnpm releve : lance le relevé sur la base de COCKPIT_DB_URL (par défaut data/cockpit.db) et répond en JSON.

import { getServiceReleve } from "@/services/container";
import { lancerReleve } from "./commande-releve";

lancerReleve(
  { relever: async () => (await getServiceReleve()).relever() },
  (texte) => process.stdout.write(texte),
  (texte) => process.stderr.write(texte),
).then((code) => process.exit(code));
