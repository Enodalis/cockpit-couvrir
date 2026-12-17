// Présentation : la configuration de Next. L'écran ne se laisse pas encadrer par un autre site, ne dit pas son
// framework, et pose des en-têtes de sécurité sur toutes ses routes.
import { describe, expect, it } from "vitest";
import config from "../../next.config";

describe("la configuration de Next", () => {
  it("ne dit pas qu'elle est servie par Next (pas d'en-tête X-Powered-By)", () => {
    expect(config.poweredByHeader).toBe(false);
  });

  it("pose les en-têtes de sécurité sur toutes les routes", async () => {
    const regles = await config.headers!();
    const toutes = regles.find((r) => r.source === "/:path*");
    expect(toutes).toBeDefined();
    const entetes = Object.fromEntries(toutes!.headers.map((h) => [h.key, h.value]));
    expect(entetes).toMatchObject({
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
    });
    // Aucune fonction sensible du navigateur n'est permise.
    for (const fonction of ["camera", "microphone", "geolocation", "payment", "usb"]) {
      expect(entetes["Permissions-Policy"]).toContain(`${fonction}=()`);
    }
  });
});
