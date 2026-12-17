// pnpm appstore:demander (lot 7) : crée une fois la demande de rapports continue (ONGOING) de l'app dans App Store
// Connect, avec une clé au rôle Admin (variables de .env.local), ou dit qu'une demande active existe déjà. C'est une
// écriture dans App Store Connect, jamais dans l'app ; le relevé, lui, ne fait que lire.

import { getServiceDemandeDeRapports } from "@/services/container";
import { texteDemandeDeRapports } from "./verification";

getServiceDemandeDeRapports()
  .demander()
  .then((issue) => {
    const { texte, code } = texteDemandeDeRapports(issue);
    process.stdout.write(texte);
    process.exit(code);
  })
  .catch(() => {
    process.stderr.write("La demande n’a pas pu tourner.\n");
    process.exit(1);
  });
