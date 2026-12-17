import { releverMaintenant } from "./actions";
import { EcranCockpit } from "@/components/ecran-cockpit";
import {
  getServiceAudience,
  getServiceEcran,
  getServiceEvolution,
  getServiceMonetisation,
  getServiceSante,
  getServiceSauvegarde,
  getServiceStores,
  getReglagesDuMode,
} from "@/services/container";

// L'écran lit la base du cockpit à chaque visite : figé au build, il montrerait une base vide.
export const dynamic = "force-dynamic";

/** La période des évolutions se lit dans l'adresse (`?periode=7`) ; le service la vérifie (30 jours par défaut). */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string | string[] }> }) {
  const { periode } = await searchParams;
  const [audience, monetisation, evolution, sante, sauvegarde, ecran, stores] = await Promise.all([
    getServiceAudience().then((s) => s.lire()),
    getServiceMonetisation().then((s) => s.lire()),
    getServiceEvolution().then((s) => s.lire(periode)),
    getServiceSante().then((s) => s.lire()),
    getServiceSauvegarde().then((s) => s.lire()),
    getServiceEcran().then((s) => s.lire()),
    getServiceStores().then((s) => s.lire(periode)),
  ]);
  const { demonstration } = getReglagesDuMode();
  return (
    <EcranCockpit
      audience={audience}
      monetisation={monetisation}
      evolution={evolution}
      sante={sante}
      sauvegarde={sauvegarde}
      ecran={ecran}
      stores={stores}
      demonstration={demonstration}
      // « Relever maintenant » (lot 6) : la version personnelle seulement.
      releverMaintenant={demonstration ? undefined : releverMaintenant}
    />
  );
}
