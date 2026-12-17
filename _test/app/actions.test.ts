// Présentation : « Relever maintenant » est une Server Action qui appelle le service du relevé à la demande (lot 6),
// puis rafraîchit l'écran quand un relevé a été écrit.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IssueDuReleve } from "@/services/releve-a-la-demande";

const relever = vi.fn<() => Promise<IssueDuReleve>>();
const refresh = vi.fn();

vi.mock("@/services/container", () => ({ getServiceReleveALaDemande: async () => ({ relever }) }));
vi.mock("next/cache", () => ({ refresh }));

const { releverMaintenant } = await import("@/app/actions");

beforeEach(() => {
  relever.mockReset();
  refresh.mockReset();
});

describe("l'action « Relever maintenant »", () => {
  it("lance le relevé, rafraîchit l'écran et rend l'issue quand un relevé a été écrit", async () => {
    for (const issue of [
      { issue: "releve", faitLe: "2026-12-16T14:32:00" },
      { issue: "sans_app", faitLe: "2026-12-16T14:32:00" },
    ] as IssueDuReleve[]) {
      relever.mockResolvedValueOnce(issue);
      expect(await releverMaintenant()).toEqual(issue);
    }
    expect(relever).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("ne rafraîchit rien quand rien n'a été écrit (relevé impossible, ou refusé en démonstration)", async () => {
    for (const issue of [{ issue: "impossible" }, { issue: "refuse" }, { issue: "en_cours" }] as IssueDuReleve[]) {
      relever.mockResolvedValueOnce(issue);
      expect(await releverMaintenant()).toEqual(issue);
    }
    expect(refresh).not.toHaveBeenCalled();
  });
});
