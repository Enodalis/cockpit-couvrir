// Couche données : les garde-fous communs aux lecteurs qui appellent le réseau (revue de sécurité) : un délai sur chaque
// appel, une lecture bornée de chaque réponse, un plafond de pages. Jamais le réseau : des fetch et des réponses factices.
import { describe, expect, it } from "vitest";
import {
  DELAI_D_UN_APPEL_MS,
  DepassementDeTaille,
  PAGES_MAX,
  TAILLE_MAX_D_UN_TELECHARGEMENT,
  avecDelai,
  delaiDepasse,
  lireBorne,
} from "@/data/reseau";

/** Un fetch qui ne répond jamais, sauf à l'abandon de son signal. */
const fetchMuet = (vus: (AbortSignal | null | undefined)[] = []) =>
  ((_: string | URL | Request, init?: RequestInit) => {
    vus.push(init?.signal);
    return new Promise<Response>((_r, rejeter) => init?.signal?.addEventListener("abort", () => rejeter(init.signal!.reason)));
  }) as typeof fetch;

describe("le délai d'un appel", () => {
  it("vaut 30 s, plafonne les pages à 50 et les téléchargements à 50 Mio", () => {
    expect(DELAI_D_UN_APPEL_MS).toBe(30_000);
    expect(PAGES_MAX).toBe(50);
    expect(TAILLE_MAX_D_UN_TELECHARGEMENT).toBe(50 * 2 ** 20);
  });

  it("pose un signal sur chaque appel, et l'abandonne au bout du délai", async () => {
    const vus: (AbortSignal | null | undefined)[] = [];
    const erreur = await avecDelai(fetchMuet(vus), 5)("https://exemple.invalid/").catch((e: unknown) => e);
    expect(vus[0]).toBeInstanceOf(AbortSignal);
    expect(delaiDepasse(erreur)).toBe(true);
    expect(delaiDepasse(new Error("autre"))).toBe(false);
  });

  it("garde le signal de l'appelant", async () => {
    const appelant = new AbortController();
    const appel = avecDelai(fetchMuet(), 60_000)("https://exemple.invalid/", { signal: appelant.signal }).catch((e: unknown) => e);
    appelant.abort(new Error("abandon de l'appelant"));
    expect(await appel).toMatchObject({ message: "abandon de l'appelant" });
  });
});

describe("la lecture bornée d'une réponse", () => {
  it("rend les octets d'une réponse dans la limite", async () => {
    expect((await lireBorne(new Response("bonjour"), 7)).toString("utf8")).toBe("bonjour");
  });

  it("s'arrête dès que la réponse dépasse la limite, sans tout lire", async () => {
    let tires = 0;
    const flux = new ReadableStream<Uint8Array>({
      pull(c) {
        tires++;
        c.enqueue(new Uint8Array(1024));
        if (tires > 1000) c.close();
      },
    });
    await expect(lireBorne(new Response(flux), 4096)).rejects.toBeInstanceOf(DepassementDeTaille);
    expect(tires).toBeLessThan(10);
  });
});
