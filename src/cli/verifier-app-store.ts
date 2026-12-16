// pnpm verifier:appstore (lot 7, critère 1) : lit App Store Connect comme le premier relevé (35 jours), avec les
// variables de .env.local, et n'écrit que l'état et la forme de la lecture : la demande de rapports, les rapports, les
// jours lus et ce qu'ils contiennent. Jamais une valeur, un identifiant ni une clé.

import { getServiceVerification } from "@/services/container";
import { texteVerificationAppStore } from "./verification";

getServiceVerification()
  .then((s) => s.verifierAppStore())
  .then((v) => {
    const { texte, code } = texteVerificationAppStore(v);
    process.stdout.write(texte);
    process.exit(code);
  })
  .catch(() => {
    process.stderr.write("La vérification n’a pas pu tourner.\n");
    process.exit(1);
  });
