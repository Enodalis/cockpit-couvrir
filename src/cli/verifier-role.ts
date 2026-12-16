// pnpm verifier:role (lot 6, critère 1) : tente, avec le rôle du cockpit, une écriture et des lectures interdites
// (dont les e-mails), chacune dans une transaction annulée, et une lecture permise. N'écrit que « refusée » ou
// « acceptée » et le code de la base. Lit .env.local.

import { getServiceVerification } from "@/services/container";
import { texteVerificationRole } from "./verification";

getServiceVerification()
  .then((s) => s.verifierRole())
  .then((v) => {
    const { texte, code } = texteVerificationRole(v);
    process.stdout.write(texte);
    process.exit(code);
  })
  .catch(() => {
    process.stderr.write("La vérification n’a pas pu tourner (base de l’app injoignable).\n");
    process.exit(1);
  });
