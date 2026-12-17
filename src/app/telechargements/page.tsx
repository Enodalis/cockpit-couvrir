import type { Metadata } from "next";
import { releverMaintenant } from "../actions";
import { EcranDeSection } from "@/components/ecran-de-section";
import { titreDeLOnglet } from "@/components/libelles";
import { getReglagesDuMode, getServiceEvolution, getServiceSections, getServiceStores } from "@/services/container";

// La section lit la base du cockpit à chaque visite : figée au build, elle montrerait une base vide.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: titreDeLOnglet(getReglagesDuMode().demonstration, "Téléchargements") };
}

/** Téléchargements (lot 12) : les stores, puis les inscriptions. La période se lit dans l'adresse (`?periode=7`). */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string | string[] }> }) {
  const { periode } = await searchParams;
  const [{ ecran, menu }, evolution, stores] = await Promise.all([
    getServiceSections().then((s) => s.lire("telechargements", periode)),
    getServiceEvolution().then((s) => s.lire(periode)),
    getServiceStores().then((s) => s.lire(periode)),
  ]);
  const { demonstration } = getReglagesDuMode();
  return (
    <EcranDeSection
      section="telechargements"
      menu={menu}
      ecran={ecran}
      evolution={evolution}
      stores={stores}
      demonstration={demonstration}
      // « Relever maintenant » (lot 6) : la version personnelle seulement.
      releverMaintenant={demonstration ? undefined : releverMaintenant}
    />
  );
}
