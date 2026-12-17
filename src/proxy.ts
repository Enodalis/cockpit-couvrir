// Le proxy de Next (Next 16 : l'ancien middleware), avant toute page (revue de sécurité) : en version personnelle, une
// requête dont l'en-tête Host n'est pas admis (rebinding DNS) reçoit 421, sans rien de l'écran. La règle vit dans
// src/services/hotes.ts ; container.ts lit la configuration. En démonstration, toutes les requêtes passent.

import { type NextRequest, NextResponse } from "next/server";
import { requeteAdmise } from "@/services/container";

export function proxy(requete: NextRequest): NextResponse {
  if (requeteAdmise(requete.headers.get("host"))) return NextResponse.next();
  return new NextResponse("Hôte non admis.", { status: 421, headers: { "content-type": "text/plain; charset=utf-8" } });
}
