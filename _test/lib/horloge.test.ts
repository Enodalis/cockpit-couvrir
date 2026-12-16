// L'horloge du cockpit : le moment présent à l'heure de Paris, quel que soit le fuseau du serveur. Le jour d'un relevé
// en dépend : deux relevés faits à 23:30 et à 00:30, heure de Paris, tombent sur deux jours différents.
import { afterEach, describe, expect, it, vi } from "vitest";
import { maintenantAParis, minuteur } from "@/lib/horloge";

afterEach(() => vi.useRealTimers());

describe("l'horloge", () => {
  it("écrit le moment à l'heure de Paris, en hiver", () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T05:00:00Z") });
    expect(maintenantAParis()).toBe("2026-12-15T06:00:00");
  });

  it("écrit le moment à l'heure de Paris, en été, et change de jour à minuit à Paris", () => {
    vi.useFakeTimers({ now: new Date("2026-06-30T21:30:00Z") });
    expect(maintenantAParis()).toBe("2026-06-30T23:30:00");
    vi.setSystemTime(new Date("2026-06-30T22:30:00Z"));
    expect(maintenantAParis()).toBe("2026-07-01T00:30:00");
  });
});

describe("le minuteur", () => {
  it("sonne au bout du délai, et pas avant", async () => {
    vi.useFakeTimers();
    let sonne = false;
    void minuteur(1_000).echeance.then(() => (sonne = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(sonne).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(sonne).toBe(true);
  });

  it("ne sonne plus une fois arrêté", async () => {
    vi.useFakeTimers();
    let sonne = false;
    const m = minuteur(1_000);
    void m.echeance.then(() => (sonne = true));
    m.arreter();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sonne).toBe(false);
  });
});
