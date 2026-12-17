// Des certificats TLS tirés pour le test, en mémoire seulement (aucune clé n'est versionnée), et un relais TLS devant une
// base PGlite servie en clair : le client `postgres` parle TLS au relais, qui répond « S » à la demande SSL du protocole
// de Postgres, chiffre avec son certificat, puis recopie vers PGlite. Le certificat est écrit en DER à la main (une
// autorité et un certificat de serveur signé par elle, ECDSA P-256), sans dépendance ni binaire externe.
import { type KeyObject, generateKeyPairSync, sign } from "node:crypto";
import net from "node:net";
import tls from "node:tls";

const longueur = (n: number): Buffer => {
  if (n < 0x80) return Buffer.from([n]);
  const octets: number[] = [];
  for (let x = n; x > 0; x >>= 8) octets.unshift(x & 0xff);
  return Buffer.from([0x80 | octets.length, ...octets]);
};
const tlv = (etiquette: number, ...contenus: Buffer[]) => {
  const contenu = Buffer.concat(contenus);
  return Buffer.concat([Buffer.from([etiquette]), longueur(contenu.length), contenu]);
};
const sequence = (...c: Buffer[]) => tlv(0x30, ...c);
const ensemble = (...c: Buffer[]) => tlv(0x31, ...c);
const entier = (n: number) => tlv(0x02, Buffer.from([n]));
const vrai = tlv(0x01, Buffer.from([0xff]));
function oid(texte: string): Buffer {
  const [a, b, ...reste] = texte.split(".").map(Number);
  const octets = [40 * a + b];
  for (const v of reste) {
    const morceau = [v & 0x7f];
    for (let x = v >> 7; x > 0; x >>= 7) morceau.unshift((x & 0x7f) | 0x80);
    octets.push(...morceau);
  }
  return tlv(0x06, Buffer.from(octets));
}
const nom = (cn: string) => sequence(ensemble(sequence(oid("2.5.4.3"), tlv(0x0c, Buffer.from(cn)))));
const temps = (d: Date) => tlv(0x17, Buffer.from(`${d.toISOString().replace(/[-:T]/g, "").slice(2, 14)}Z`));
const extension = (id: string, critique: boolean, valeur: Buffer) =>
  sequence(oid(id), ...(critique ? [vrai] : []), tlv(0x04, valeur));
const ECDSA_SHA256 = sequence(oid("1.2.840.10045.4.3.2"));

type Paire = { publicKey: KeyObject; privateKey: KeyObject };
const paire = (): Paire => generateKeyPairSync("ec", { namedCurve: "P-256" });

function certificat({ serie, emetteur, sujet, cle, signataire, autorite, nomsDHote }: {
  serie: number;
  emetteur: string;
  sujet: string;
  cle: KeyObject;
  signataire: KeyObject;
  autorite: boolean;
  nomsDHote: string[];
}): string {
  const maintenant = Date.now();
  const extensions = autorite
    ? [
        extension("2.5.29.19", true, sequence(vrai)),
        extension("2.5.29.15", true, tlv(0x03, Buffer.from([0x01, 0x06]))),
      ]
    : [extension("2.5.29.17", false, sequence(...nomsDHote.map((n) => tlv(0x82, Buffer.from(n)))))];
  const tbs = sequence(
    tlv(0xa0, entier(2)),
    entier(serie),
    ECDSA_SHA256,
    nom(emetteur),
    sequence(temps(new Date(maintenant - 3_600_000)), temps(new Date(maintenant + 86_400_000))),
    nom(sujet),
    cle.export({ type: "spki", format: "der" }),
    tlv(0xa3, sequence(...extensions)),
  );
  const der = sequence(tbs, ECDSA_SHA256, tlv(0x03, Buffer.concat([Buffer.from([0]), sign("sha256", tbs, signataire)])));
  const base64 = der.toString("base64").match(/.{1,64}/g)!.join("\n");
  return `-----BEGIN CERTIFICATE-----\n${base64}\n-----END CERTIFICATE-----\n`;
}

/** Une autorité fictive : son certificat (le « certificat racine » à poser dans COCKPIT_APP_DB_CA) et sa clé. */
export type Autorite = { certificat: string; cle: KeyObject; nom: string };

export function autoriteFictive(nomDeLAutorite = "Autorite fictive du test"): Autorite {
  const { publicKey, privateKey } = paire();
  return {
    nom: nomDeLAutorite,
    cle: privateKey,
    certificat: certificat({ serie: 1, emetteur: nomDeLAutorite, sujet: nomDeLAutorite, cle: publicKey, signataire: privateKey, autorite: true, nomsDHote: [] }),
  };
}

/** Le certificat d'un serveur, pour ces noms d'hôte, signé par l'autorité ; et sa clé, en PEM, pour le relais. */
export function certificatDeServeur(autorite: Autorite, nomsDHote: string[]): { cert: string; key: string } {
  const { publicKey, privateKey } = paire();
  return {
    cert: certificat({ serie: 2, emetteur: autorite.nom, sujet: nomsDHote[0], cle: publicKey, signataire: autorite.cle, autorite: false, nomsDHote }),
    key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

const DEMANDE_SSL = 80877103;

/**
 * Un relais TLS sur un port libre de la machine, devant `cible` (une base servie en clair). Il n'accepte que la demande
 * SSL du protocole : un client qui parle en clair est coupé. Rend son port, et `arreter`.
 */
export async function relaisTls(cible: { hote: string; port: number }, identite: { cert: string; key: string }) {
  const sockets = new Set<net.Socket>();
  const serveur = net.createServer((brut) => {
    sockets.add(brut);
    brut.on("error", () => brut.destroy());
    brut.once("data", (premier) => {
      brut.pause();
      if (premier.length !== 8 || premier.readInt32BE(4) !== DEMANDE_SSL) {
        brut.destroy();
        return;
      }
      brut.write("S");
      const securise = new tls.TLSSocket(brut, { isServer: true, ...identite });
      securise.on("error", () => securise.destroy());
      // La base n'est jointe qu'une fois la poignée de main TLS réussie : un client qui refuse le certificat ne
      // l'atteint jamais.
      securise.once("secure", () => {
        const amont = net.connect(cible.port, cible.hote);
        sockets.add(amont);
        securise.on("error", () => amont.destroy());
        amont.on("error", () => securise.destroy());
        securise.on("close", () => amont.destroy());
        amont.on("close", () => securise.destroy());
        securise.pipe(amont).pipe(securise);
      });
    });
  });
  await new Promise<void>((resoudre) => serveur.listen(0, "127.0.0.1", resoudre));
  const port = (serveur.address() as net.AddressInfo).port;
  return {
    port,
    arreter: () =>
      new Promise<void>((resoudre) => {
        for (const s of sockets) s.destroy();
        serveur.close(() => resoudre());
      }),
  };
}
