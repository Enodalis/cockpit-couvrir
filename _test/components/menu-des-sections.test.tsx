// @vitest-environment jsdom
// Présentation : le menu des trois sections (lot 12), d'après docs/designs/lot-7.html (section 6) et
// docs/designs/lot-12.html. Sur PC, shadcn Sidebar, toujours ouverte ; au téléphone, le même menu dans un Sheet,
// ouvert par le bouton de l'en-tête.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MenuDesSections, NavigationLaterale } from "@/components/menu-des-sections";
import { MenuTelephone } from "@/components/menu-telephone";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import { vueDuMenu } from "@/services/sections";

afterEach(cleanup);

// Un lien de Next sans routeur : une ancre, qui ne navigue pas dans jsdom.
vi.mock("next/link", () => ({
  default: ({ href, children, onClick, ...props }: ComponentProps<"a">) => (
    <a href={String(href)} {...props} onClick={(e) => { e.preventDefault(); onClick?.(e); }}>
      {children}
    </a>
  ),
}));

const A_JOUR: EtatDeSourceVu = { etat: "a_jour" };
const EN_ECHEC: EtatDeSourceVu = { etat: "en_echec", depuis: "2026-12-16T06:00:00", valeurDu: "2026-12-15T06:00:00" };
const SOURCES = { app: A_JOUR, app_store: A_JOUR, google_play: { etat: "non_branchee" } as EtatDeSourceVu, sauvegarde: { etat: "non_branchee" } as EtatDeSourceVu };
const AS_EN_ECHEC = { ...SOURCES, app_store: EN_ECHEC };

const texte = (el: HTMLElement) => (el.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");
const dans = (ui: React.ReactNode) => render(<SidebarProvider>{ui}</SidebarProvider>);

describe("le menu sur PC", () => {
  it("nomme le produit, puis une entrée par section, sa ligne de contenu, et la section courante", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "telechargements", sources: SOURCES })} demonstration />);
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(texte(nav)).toContain("Couvrir or not · démonstrationCockpit");
    const liens = within(nav).getAllByRole("link");
    expect(liens.map((l) => texte(l))).toEqual([
      "TéléchargementsStores, inscriptions",
      "Dans l’appComptes, notifications, monétisation",
      "MonitoringMétéo, erreurs, plantages, tâches, base",
    ]);
    expect(liens.map((l) => l.getAttribute("aria-current"))).toEqual(["page", null, null]);
  });

  it("en version personnelle, le produit ne porte pas le nom de la démonstration", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration={false} />);
    expect(texte(screen.getByRole("navigation", { name: "Sections" }))).toContain("Couvrir or notCockpit");
    expect(texte(screen.getByRole("navigation", { name: "Sections" }))).not.toContain("démonstration");
  });

  it("Étant donné l'App Store en échec, alors le menu dit « App Store en échec » sur Téléchargements et sur Monitoring", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "app", sources: AS_EN_ECHEC })} demonstration />);
    const liens = within(screen.getByRole("navigation", { name: "Sections" })).getAllByRole("link").map((l) => texte(l));
    expect(liens).toEqual([
      "TéléchargementsApp Store en échec",
      "Dans l’appComptes, notifications, monétisation",
      "MonitoringApp Store en échec",
    ]);
  });

  it("Étant donné Google Play en échec, alors le menu dit « Google Play en échec » sur Téléchargements et sur Monitoring (lot 8)", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "app", sources: { ...SOURCES, google_play: EN_ECHEC } })} demonstration />);
    const liens = within(screen.getByRole("navigation", { name: "Sections" })).getAllByRole("link").map((l) => texte(l));
    expect(liens).toEqual([
      "TéléchargementsGoogle Play en échec",
      "Dans l’appComptes, notifications, monétisation",
      "MonitoringGoogle Play en échec",
    ]);
  });

  it("nomme toutes les sources en échec, dans l'ordre des sources", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "telechargements", sources: { ...AS_EN_ECHEC, app: EN_ECHEC } })} demonstration />);
    const liens = within(screen.getByRole("navigation", { name: "Sections" })).getAllByRole("link").map((l) => texte(l));
    expect(liens).toEqual([
      "TéléchargementsBase de l’app et App Store en échec",
      "Dans l’appBase de l’app en échec",
      "MonitoringBase de l’app et App Store en échec",
    ]);
  });

  it("Étant donné 7 jours choisis, chaque entrée garde la période", () => {
    dans(<MenuDesSections menu={vueDuMenu({ courante: "monitoring", sources: SOURCES, periode: "7" })} demonstration />);
    expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual([
      "/telechargements?periode=7",
      "/app?periode=7",
      "/monitoring?periode=7",
    ]);
  });

  it("est caché au téléphone, où le menu dépliant le remplace", () => {
    dans(<NavigationLaterale menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration />);
    const barre = screen.getByRole("navigation", { name: "Sections" }).closest("[data-slot='sidebar']");
    expect(barre?.className).toMatch(/(^|\s)hidden(\s|$)/);
    expect(barre?.className).toContain("sm:flex");
  });
});

describe("le menu au téléphone (lot 12, menu latéral dépliant)", () => {
  const bouton = (nom: string | RegExp) => screen.getByRole("button", { name: nom });

  it("le bouton de l'en-tête nomme la section courante, fermé au départ", () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "telechargements", sources: SOURCES })} demonstration />);
    expect(bouton("Menu · Téléchargements").getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("un incident d'une autre section se lit sur le bouton du menu", () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: AS_EN_ECHEC })} demonstration />);
    expect(bouton("Menu · Dans l’app · en échec")).toBeTruthy();
  });

  it("ne dit rien de plus quand l'incident ne nourrit que la section courante", () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "monitoring", sources: { ...SOURCES, sauvegarde: EN_ECHEC } })} demonstration />);
    expect(bouton("Menu · Monitoring")).toBeTruthy();
  });

  it("se déplie depuis l'en-tête : le menu du PC, le focus dedans", async () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: AS_EN_ECHEC, periode: "7" })} demonstration />);
    fireEvent.click(bouton("Menu · Dans l’app · en échec"));
    const panneau = await screen.findByRole("dialog");
    const liens = within(panneau).getAllByRole("link");
    expect(liens.map((l) => texte(l))).toEqual([
      "TéléchargementsApp Store en échec",
      "Dans l’appComptes, notifications, monétisation",
      "MonitoringApp Store en échec",
    ]);
    expect(liens[0].getAttribute("href")).toBe("/telechargements?periode=7");
    await waitFor(() => expect(panneau.contains(document.activeElement)).toBe(true));
  });

  it("se replie par « Fermer le menu », et le focus revient au bouton", async () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration />);
    fireEvent.click(bouton("Menu · Dans l’app"));
    const panneau = await screen.findByRole("dialog");
    fireEvent.click(within(panneau).getByRole("button", { name: "Fermer le menu" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(bouton("Menu · Dans l’app")));
  });

  it("se replie par Échap", async () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration />);
    fireEvent.click(bouton("Menu · Dans l’app"));
    const panneau = await screen.findByRole("dialog");
    fireEvent.keyDown(panneau, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("se replie au choix d'une section", async () => {
    dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration />);
    fireEvent.click(bouton("Menu · Dans l’app"));
    const panneau = await screen.findByRole("dialog");
    fireEvent.click(within(panneau).getByRole("link", { name: /^Monitoring/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("n'existe qu'au téléphone", () => {
    const { container } = dans(<MenuTelephone menu={vueDuMenu({ courante: "app", sources: SOURCES })} demonstration />);
    expect(container.querySelector(".sm\\:hidden")).not.toBeNull();
  });
});
