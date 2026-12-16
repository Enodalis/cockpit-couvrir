// L'horloge du cockpit : le moment présent à l'heure de Paris, quel que soit le fuseau du serveur. Le jour d'un relevé
// en dépend : deux relevés faits à 23:30 et à 00:30, heure de Paris, tombent sur deux jours différents.
import { afterEach, describe, expect, it, vi } from "vitest";
import { aParis, maintenantAParis } from "@/lib/horloge";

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

describe("un instant UTC à l'heure de Paris (lot 9)", () => {
  it("ajoute une heure en hiver et deux en été, et change de jour à minuit à Paris", () => {
    expect(aParis("2026-12-16T06:00:12Z")).toBe("2026-12-16T07:00:12");
    expect(aParis("2026-07-01T05:01:00Z")).toBe("2026-07-01T07:01:00");
    expect(aParis("2026-12-31T23:30:00Z")).toBe("2027-01-01T00:30:00");
  });

  it("refuse un instant qui n'est pas en UTC", () => {
    expect(() => aParis("2026-12-16T06:00:12")).toThrow();
    expect(() => aParis("n'importe quoi")).toThrow();
  });
});
