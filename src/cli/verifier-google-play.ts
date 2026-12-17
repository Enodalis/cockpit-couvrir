// pnpm verifier:googleplay (lot 8, critères 1 et 2) : lit Google Play comme le relevé (90 jours de l'export de la Play
// Console, 30 jours d'Android vitals), avec les variables de .env.local, et n'écrit que chaque étape de la lecture et la
// forme de ce qu'elle a lu. Jamais une clé, un identifiant (paquet, bucket, adresse du compte de service) ni une valeur.

import { getServiceVerification } from "@/services/container";
import { texteVerificationGooglePlay } from "./verification";

getServiceVerification()
  .then((s) => s.verifierGooglePlay())
  .then((v) => {
    const { texte, code } = texteVerificationGooglePlay(v);
    process.stdout.write(texte);
    process.exit(code);
  })
  .catch(() => {
    process.stderr.write("La vérification n’a pas pu tourner.\n");
    process.exit(1);
  });
