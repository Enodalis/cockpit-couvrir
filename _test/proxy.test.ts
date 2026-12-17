// Le proxy de Next (src/proxy.ts, revue de sécurité) : en version personnelle, une requête dont l'en-tête Host n'est pas
// admis reçoit 421, avant toute page ; en démonstration, toutes passent.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

const requete = (hote: string) => new NextRequest(`http://${hote}/audience`, { headers: { host: hote } });

describe("le proxy de l'écran", () => {
  it("en version personnelle, refuse (421) un hôte non admis, et laisse passer l'hôte du lanceur", async () => {
    vi.stubEnv("COCKPIT_MODE", "personnel");
    vi.stubEnv("COCKPIT_HOTES_ADMIS", "100.101.102.103:3080");
    const refusee = proxy(requete("attaquant.example:3080"));
    expect(refusee.status).toBe(421);
    expect(await refusee.text()).toBe("Hôte non admis.");
    const admise = proxy(requete("100.101.102.103:3080"));
    expect(admise.headers.get("x-middleware-next")).toBe("1");
  });

  it("en démonstration, laisse tout passer", () => {
    vi.stubEnv("COCKPIT_MODE", "");
    vi.stubEnv("COCKPIT_HOTES_ADMIS", "");
    expect(proxy(requete("demo.example")).headers.get("x-middleware-next")).toBe("1");
  });
});
