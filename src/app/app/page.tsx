import type { Metadata } from "next";
import { releverMaintenant } from "../actions";
import { EcranDeSection } from "@/components/ecran-de-section";
import { titreDeLOnglet } from "@/components/libelles";
import {
  getReglagesDuMode,
  getServiceAudience,
  getServiceEvolution,
  getServiceMonetisation,
  getServiceSections,
} from "@/services/container";

// La section lit la base du cockpit à chaque visite : figée au build, elle montrerait une base vide.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: titreDeLOnglet(getReglagesDuMode().demonstration, "Dans l’app") };
}

/** Dans l'app (lot 12) : les comptes, les notifications, puis toute la monétisation. */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string | string[] }> }) {
  const { periode } = await searchParams;
  const [{ ecran, menu }, audience, monetisation, evolution] = await Promise.all([
    getServiceSections().then((s) => s.lire("app", periode)),
    getServiceAudience().then((s) => s.lire()),
    getServiceMonetisation().then((s) => s.lire()),
    getServiceEvolution().then((s) => s.lire(periode)),
  ]);
  const { demonstration } = getReglagesDuMode();
  return (
    <EcranDeSection
      section="app"
      menu={menu}
      ecran={ecran}
      audience={audience}
      monetisation={monetisation}
      evolution={evolution}
      demonstration={demonstration}
      // « Relever maintenant » (lot 6) : la version personnelle seulement.
      releverMaintenant={demonstration ? undefined : releverMaintenant}
    />
  );
}
