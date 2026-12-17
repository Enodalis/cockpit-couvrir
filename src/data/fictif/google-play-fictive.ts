// Couche données : le jeu fictif de Google Play (lot 8), de la forme de l'export de la Play Console et d'Android vitals.
// Il n'est dérivé d'aucune donnée réelle : chaque jour, les installations suivent les comptes créés ce jour-là dans le
// jeu fictif de l'app (un peu moins de la moitié de l'App Store fictif), les acquisitions depuis la fiche en sont la plus
// grande part, et les visiteurs de la fiche environ quatre fois les acquisitions (une fiche qui convertit moins que
// celle de l'App Store). Une app en lancement : rien avant son premier compte.
//
// Chaque jour se tire de son propre flux de hasard, dérivé de la graine, du store et du jour, jamais du moment du
// relevé : deux relevés voient le même passé, et l'App Store fictif, sur son propre flux, ne change pas. Comme Google,
// le jeu dépose l'export d'un jour quatre jours plus tard (3 à 7 jours chez Google), et Android vitals le couvre à J−2 ;
// un jour couvert sans rapport compte zéro plantage et zéro blocage.

import type { LignesApp, SourceApp } from "../sources/app";
import type { DemandeGooglePlay, LignesGooglePlay, SourceGooglePlay } from "../sources/google-play";

const JOUR = 86_400_000;
/** Le sel du flux de hasard de Google Play (celui de l'App Store est à part). */
const SEL_GOOGLE_PLAY = 0x47504c59;
/** La Play Console dépose l'export d'un jour à J+4. */
const DELAI_DE_L_EXPORT_JOURS = 4;
/** Android vitals couvre un jour à J+2. */
const DELAI_D_ANDROID_VITALS_JOURS = 2;
/** La part des installations de Google Play rapportée aux comptes créés, avant le hasard du jour. */
const INSTALLATIONS_PAR_COMPTE = 0.45 / 0.47;
/** La part des jours où Android vitals reçoit un plantage, puis un blocage. */
const PART_DES_JOURS_DE_PLANTAGES = 0.15;
const PART_DES_JOURS_DE_BLOCAGES = 0.06;

/** Générateur pseudo-aléatoire mulberry32 : la même graine rend toujours la même suite. */
function generateur(graine: number): () => number {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const FORMAT_JOUR = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const jourDeParis = (instant: string) => FORMAT_JOUR.format(new Date(instant));
const decaler = (jour: string, jours: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + jours * JOUR).toISOString().slice(0, 10);
const numeroDuJour = (jour: string) => Math.round(Date.parse(`${jour}T00:00:00Z`) / JOUR);
const plusTard = (a: string, b: string) => (a > b ? a : b);
const plusTot = (a: string, b: string) => (a < b ? a : b);

/** Les lignes d'un monde fictif de l'app, telles que Google les publiait à `moment`. */
function lignes(graine: number, app: LignesApp, moment: string, demande: DemandeGooglePlay): LignesGooglePlay {
  const comptesParJour = new Map<string, number>();
  for (const c of app.comptes) {
    const jour = jourDeParis(c.creeLe);
    comptesParJour.set(jour, (comptesParJour.get(jour) ?? 0) + 1);
  }
  const resultat: LignesGooglePlay = { export: [], androidVitals: [] };
  const premier = [...comptesParJour.keys()].sort()[0];
  if (!premier) return resultat;
  const aujourdhui = moment.slice(0, 10);
  const hasardDu = (jour: string) => generateur(Math.imul(graine, 1_000_003) ^ SEL_GOOGLE_PLAY ^ Math.imul(numeroDuJour(jour), 7919));

  const finDeLExport = plusTot(demande.jusquAu, decaler(aujourdhui, -DELAI_DE_L_EXPORT_JOURS));
  for (let jour = plusTard(premier, demande.depuis); jour <= finDeLExport; jour = decaler(jour, 1)) {
    const hasard = hasardDu(jour);
    const comptes = comptesParJour.get(jour) ?? 0;
    const installations = Math.max(0, Math.round(comptes * INSTALLATIONS_PAR_COMPTE + (hasard() - 0.4) * 2));
    const installationsDepuisFiche = Math.round(installations * (0.7 + hasard() * 0.2));
    const vuesFiche = Math.round(installationsDepuisFiche / 0.24 + 1 + hasard() * 4);
    resultat.export.push({ jour, installations, vuesFiche, installationsDepuisFiche });
  }

  const finDeVitals = decaler(aujourdhui, -DELAI_D_ANDROID_VITALS_JOURS);
  const debutDeVitals = plusTard(premier, decaler(finDeVitals, -(demande.joursAndroidVitals - 1)));
  for (let jour = debutDeVitals; jour <= finDeVitals; jour = decaler(jour, 1)) {
    // Un second flux du même jour : les plantages ne déplacent aucun chiffre de l'export.
    const hasard = generateur(Math.imul(graine, 1_000_003) ^ SEL_GOOGLE_PLAY ^ Math.imul(numeroDuJour(jour), 7919) ^ 0x5649);
    const plantages = hasard() < PART_DES_JOURS_DE_PLANTAGES ? 1 + Math.floor(hasard() * 2) : 0;
    const blocages = hasard() < PART_DES_JOURS_DE_BLOCAGES ? 1 : 0;
    resultat.androidVitals.push({ jour, plantages, blocages });
  }
  return resultat;
}

/** Google Play fictif, adossé au jeu fictif de l'app (ses comptes), qui sait aussi dire ce qui était publié à un moment passé. */
export function creerSourceGooglePlayFictive(options: {
  graine: number;
  app: Pick<SourceApp, "lire"> & { aLaDate(moment: string): SourceApp };
  maintenant: () => string;
}): SourceGooglePlay & { aLaDate(moment: string): SourceGooglePlay } {
  return {
    nom: "google_play",
    async lire(demande) {
      return lignes(options.graine, await options.app.lire(), options.maintenant(), demande);
    },
    aLaDate(moment) {
      return { nom: "google_play", lire: async (demande) => lignes(options.graine, await options.app.aLaDate(moment).lire(), moment, demande) };
    },
  };
}
