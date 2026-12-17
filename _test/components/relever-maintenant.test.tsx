// @vitest-environment jsdom
// Présentation : « Relever maintenant » (lot 6), d'après docs/designs/lot-6.html. Un Button calme dans l'en-tête, à
// côté de la date du dernier relevé ; la ligne sous le bouton dit l'attente, puis le retour du geste.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReleverMaintenant } from "@/components/relever-maintenant";
import type { IssueDuReleve } from "@/services/releve-a-la-demande";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Une action qu'on termine à la main, pour voir l'état « en cours ». */
function actionEnAttente() {
  let terminer: (issue: IssueDuReleve) => void = () => {};
  let echouer: (erreur: Error) => void = () => {};
  const action = vi.fn(
    () =>
      new Promise<IssueDuReleve>((resolve, reject) => {
        terminer = resolve;
        echouer = reject;
      }),
  );
  return { action, terminer: (i: IssueDuReleve) => terminer(i), echouer: (e: Error) => echouer(e) };
}

const bouton = () => screen.getByRole("button", { name: "Relever maintenant" });
const ligne = () => screen.getByRole("status");
const texte = () => (document.body.textContent ?? "").replace(/[  ]/g, " ");

describe("Relever maintenant", () => {
  it("au repos : le bouton à côté de la date, aucune ligne de retour", () => {
    render(<ReleverMaintenant action={vi.fn()}>Dernier relevé le 16 déc. à 06:00</ReleverMaintenant>);
    expect(bouton().hasAttribute("disabled")).toBe(false);
    expect(texte()).toContain("Dernier relevé le 16 déc. à 06:00");
    expect(ligne().textContent).toBe("");
  });

  it("pendant le relevé : le bouton n'est plus pressable, garde son libellé, et la raison s'écrit dessous", async () => {
    const { action, terminer } = actionEnAttente();
    render(<ReleverMaintenant action={action}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toBe("Relevé en cours : lecture de la base de l’app."));
    expect(bouton().hasAttribute("disabled") || bouton().getAttribute("aria-disabled") === "true").toBe(true);
    fireEvent.click(bouton());
    expect(action).toHaveBeenCalledTimes(1);
    await act(async () => terminer({ issue: "releve", faitLe: "2026-12-16T14:32:00" }));
  });

  it("au-delà de 10 secondes, la phrase dit que la base répond lentement", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { action, terminer } = actionEnAttente();
    render(<ReleverMaintenant action={action}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toContain("Relevé en cours"));
    await act(async () => vi.advanceTimersByTime(10_000));
    expect(ligne().textContent).toBe("Toujours en cours. La base de l’app répond lentement.");
    await act(async () => terminer({ issue: "releve", faitLe: "2026-12-16T14:32:00" }));
  });

  it("après un relevé réussi : « Relevé à 14:32 : les chiffres de l'app sont à jour. », l'heure en foin", async () => {
    render(<ReleverMaintenant action={async () => ({ issue: "releve", faitLe: "2026-12-16T14:32:00" })}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toBe("Relevé à 14:32 : les chiffres de l’app sont à jour."));
    expect(screen.getByText("14:32").className).toContain("text-foin");
    expect(ligne().className).toContain("text-brume");
    expect(bouton().hasAttribute("disabled")).toBe(false);
  });

  it("après un relevé sans la base de l'app : la phrase en foin, sans message technique", async () => {
    render(<ReleverMaintenant action={async () => ({ issue: "sans_app", faitLe: "2026-12-16T14:32:00" })}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toBe("Relevé à 14:32, sans la base de l’app."));
    expect(ligne().className).toContain("text-foin");
  });

  it("quand le relevé n'a pas pu tourner, ou que l'action échoue : la phrase dit quoi faire, en foin", async () => {
    render(<ReleverMaintenant action={async () => ({ issue: "impossible" })}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toBe("Le relevé n’a pas pu tourner. Réessayez dans un moment."));
    expect(ligne().className).toContain("text-foin");
    cleanup();

    const { action, echouer } = actionEnAttente();
    render(<ReleverMaintenant action={action}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await act(async () => echouer(new Error("réseau coupé")));
    await vi.waitFor(() => expect(ligne().textContent).toBe("Le relevé n’a pas pu tourner. Réessayez dans un moment."));
  });

  it("quand un relevé est déjà en cours, ou dépasse 2 minutes : la phrase dit de recharger plus tard, en brume", async () => {
    render(<ReleverMaintenant action={async () => ({ issue: "en_cours" })}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await vi.waitFor(() =>
      expect(ligne().textContent).toBe("Un relevé est en cours. Rechargez la page dans quelques minutes pour voir ses chiffres."),
    );
    expect(ligne().className).toContain("text-brume");
  });

  it("la pression suivante efface le retour précédent, remplacé par l'attente", async () => {
    const { action, terminer } = actionEnAttente();
    render(<ReleverMaintenant action={action}>date</ReleverMaintenant>);
    fireEvent.click(bouton());
    await act(async () => terminer({ issue: "sans_app", faitLe: "2026-12-16T14:32:00" }));
    await vi.waitFor(() => expect(ligne().textContent).toContain("sans la base"));
    fireEvent.click(bouton());
    await vi.waitFor(() => expect(ligne().textContent).toBe("Relevé en cours : lecture de la base de l’app."));
    await act(async () => terminer({ issue: "releve", faitLe: "2026-12-16T14:40:00" }));
  });
});
