// pnpm verifier:releve (lot 6, critère 2) : compare le dernier relevé de la base du cockpit à des comptes faits à la
// main sur la vraie base de l'app, par le rôle du cockpit. N'écrit que « égal » ou « différent » par chiffre. À lancer
// juste après un relevé (« Relever maintenant » ou pnpm releve) : une ligne ajoutée ou retirée depuis peut faire
// différer un compte. Lit .env.local.

import { getServiceVerification } from "@/services/container";
import { texteVerificationReleve, texteTls } from "./verification";

getServiceVerification()
  .then(async (s) => {
    // L'état de TLS d'abord, en mots : il dit aussi pourquoi une connexion échoue.
    process.stdout.write(texteTls(s.tls));
    return s.verifierReleve();
  })
  .then((v) => {
    const { texte, code } = texteVerificationReleve(v);
    process.stdout.write(texte);
    process.exit(code);
  })
  .catch(() => {
    process.stderr.write("La vérification n’a pas pu tourner (base du cockpit ou de l’app injoignable).\n");
    process.exit(1);
  });
