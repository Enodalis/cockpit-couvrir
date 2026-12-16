"use server";

// « Relever maintenant » (lot 6) : une Server Action qui appelle le service du relevé à la demande, puis rafraîchit
// l'écran quand un relevé a été écrit. Le service refuse en démonstration : l'action, appelable sans le bouton, ne
// relève jamais la base fixe.

import { refresh } from "next/cache";
import { getServiceReleveALaDemande } from "@/services/container";
import type { IssueDuReleve } from "@/services/releve-a-la-demande";

export async function releverMaintenant(): Promise<IssueDuReleve> {
  const issue = await (await getServiceReleveALaDemande()).relever();
  if (issue.issue === "releve" || issue.issue === "sans_app") refresh();
  return issue;
}
