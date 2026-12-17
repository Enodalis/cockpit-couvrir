import type { Metadata } from "next";
import { releverMaintenant } from "../actions";
import { EcranDeSection } from "@/components/ecran-de-section";
import { titreDeLOnglet } from "@/components/libelles";
import {
  getReglagesDuMode,
  getServiceSante,
  getServiceSauvegarde,
  getServiceSections,
  getServiceStores,
} from "@/services/container";

// La section lit la base du cockpit à chaque visite : figée au build, elle montrerait une base vide.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: titreDeLOnglet(getReglagesDuMode().demonstration, "Monitoring") };
}

/**
 * Monitoring (lot 12) : la santé technique, plantages compris, sur 30 jours fixes : pas de sélecteur de période, mais
 * la période de l'adresse est gardée par le menu, pour les autres sections.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string | string[] }> }) {
  const { periode } = await searchParams;
  const [{ ecran, menu }, sante, sauvegarde, stores] = await Promise.all([
    getServiceSections().then((s) => s.lire("monitoring", periode)),
    getServiceSante().then((s) => s.lire()),
    getServiceSauvegarde().then((s) => s.lire()),
    // Les plantages sont sur 30 jours, quelle que soit la période.
    getServiceStores().then((s) => s.lire()),
  ]);
  const { demonstration } = getReglagesDuMode();
  return (
    <EcranDeSection
      section="monitoring"
      menu={menu}
      ecran={ecran}
      sante={sante}
      sauvegarde={sauvegarde}
      stores={stores}
      demonstration={demonstration}
      // « Relever maintenant » (lot 6) : la version personnelle seulement.
      releverMaintenant={demonstration ? undefined : releverMaintenant}
    />
  );
}
