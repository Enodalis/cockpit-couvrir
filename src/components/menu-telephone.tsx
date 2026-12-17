"use client";

import { useState } from "react";
import { MenuDesSections } from "@/components/menu-des-sections";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { VueDuMenu } from "@/services/sections";

/** Le bouton calme du design system (comme « Relever maintenant ») : 44 de haut, contour nuit-trait, texte foin. */
const BOUTON =
  "h-11 border-nuit-trait bg-nuit-carte px-4 text-sm font-medium text-foin hover:bg-nuit-survol hover:text-foin focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brume active:opacity-70";

/**
 * Le menu au téléphone (lot 12, décidé le 17 déc. : docs/designs/lot-12.html, section 5). Un bouton de l'en-tête
 * nomme la section courante, et dit « · en échec » quand une source en échec nourrit une autre section ; il ouvre le
 * menu du PC dans un panneau à gauche (shadcn `Sheet`, sur un voile nuit). Le panneau se replie au choix d'une
 * section, par « Fermer le menu », par un appui sur le voile et par Échap ; le focus y entre et revient au bouton.
 */
export function MenuTelephone({ menu, demonstration }: { menu: VueDuMenu; demonstration: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const courante = menu.entrees.find((e) => e.courante);
  const libelle = `Menu · ${courante?.titre ?? "sections"}${menu.echecAilleurs ? " · en échec" : ""}`;
  return (
    <div className="sm:hidden">
      <Sheet open={ouvert} onOpenChange={setOuvert}>
        <SheetTrigger render={<Button variant="outline" className={BOUTON} />}>{libelle}</SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-72 max-w-[calc(100vw-3rem)] gap-0 overflow-y-auto border-nuit-trait bg-nuit p-4 text-foin shadow-none"
        >
          <SheetTitle className="sr-only">Sections</SheetTitle>
          <SheetClose render={<Button variant="outline" className={`${BOUTON} mb-4 self-start`} />}>Fermer le menu</SheetClose>
          <nav aria-label="Sections">
            <MenuDesSections menu={menu} demonstration={demonstration} onChoisir={() => setOuvert(false)} />
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
