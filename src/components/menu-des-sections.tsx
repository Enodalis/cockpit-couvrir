"use client";

import Link from "next/link";
import { SOURCES_COURTES } from "@/components/libelles";
import { SurTitre } from "@/components/sur-titre";
import { Sidebar, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { NomDeSource } from "@/services/etat-des-sources";
import type { VueDuMenu } from "@/services/sections";

/** « Base de l’app et App Store » */
const enumerer = (noms: string[]) => (noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}`);

/** Le signe d'incident en mots (lot 12) : « App Store en échec », les sources dans l'ordre que le service a donné. */
export const enEchec = (sources: NomDeSource[]) => `${enumerer(sources.map((s) => SOURCES_COURTES[s]))} en échec`;

/**
 * Le menu des sections (lot 12), d'après docs/designs/lot-7.html (section 6) et docs/designs/lot-12.html : le nom du
 * produit, puis une entrée par section, sa ligne de contenu ou, à sa place, ses sources en échec en foin. Chaque entrée
 * est un lien qui garde la période ; la section courante est annoncée « page courante ». Le même menu sert sur PC
 * (toujours ouvert) et au téléphone (dans un panneau dépliant).
 */
export function MenuDesSections({
  menu,
  demonstration,
  onChoisir,
}: {
  menu: VueDuMenu;
  demonstration: boolean;
  /** Au téléphone : choisir une section replie le menu. */
  onChoisir?: () => void;
}) {
  return (
    <>
      <div className="px-3 pb-6">
        <SurTitre>{demonstration ? "Couvrir or not · démonstration" : "Couvrir or not"}</SurTitre>
        <p className="mt-1 font-heading text-feuille font-bold tracking-tight text-foin">Cockpit</p>
      </div>
      <SidebarMenu className="gap-1">
        {menu.entrees.map((e) => (
          <SidebarMenuItem key={e.cle}>
            <SidebarMenuButton
              isActive={e.courante}
              render={<Link href={e.adresse} aria-current={e.courante ? "page" : undefined} onClick={onChoisir} />}
              className="h-auto min-h-11 items-start rounded-lg border border-transparent px-3 py-2.5 text-base font-medium text-brume transition-colors duration-120 hover:bg-transparent hover:text-foin focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brume active:bg-transparent active:opacity-70 data-active:border-nuit-trait data-active:bg-nuit-haute data-active:font-medium data-active:text-foin motion-reduce:transition-none"
            >
              <div>
                {e.titre}
                {e.enEchec.length > 0 ? (
                  <p className="mt-0.5 text-sm font-normal text-foin">{enEchec(e.enEchec)}</p>
                ) : (
                  <p className="mt-0.5 text-sm font-normal text-brume">{e.contenu}</p>
                )}
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </>
  );
}

/** Le menu sur PC (shadcn `Sidebar`, 232 px, non repliable) ; au téléphone, le menu dépliant le remplace. */
export function NavigationLaterale({ menu, demonstration }: { menu: VueDuMenu; demonstration: boolean }) {
  return (
    <Sidebar collapsible="none" className="sticky top-0 hidden h-svh shrink-0 overflow-y-auto border-r border-nuit-trait px-4 py-8 sm:flex">
      <nav aria-label="Sections">
        <MenuDesSections menu={menu} demonstration={demonstration} />
      </nav>
    </Sidebar>
  );
}
