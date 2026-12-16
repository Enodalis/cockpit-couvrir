// Couche données : la santé technique du jeu fictif de l'app (lot 5). Chaque jour, chaque passage se tire d'une graine
// qui dépend du jour (ou de l'instant) et non du moment du relevé : deux relevés successifs voient le même passé, comme
// dans la vraie base. Rien n'est dérivé d'une donnée réelle : les noms des travaux, leurs rythmes et ce qu'ils font
// sont inventés, génériques, sans lien avec ceux de l'app.

import type { LignesSante, OrigineDErreur, StatutDeReception } from "../sources/app";

const JOUR = 86_400_000;
const MINUTE = 60_000;
/** L'app efface ses erreurs au bout de 15 jours, ses passages et ses réceptions au bout de 30. */
const GARDE_ERREURS_JOURS = 15;
const GARDE_JOURNAUX_JOURS = 30;
const MIO = 1024 * 1024;

/** Les travaux planifiés, inventés : nom, expression cron, et s'il appelle une fonction du serveur. */
const TACHES: [nom: string, planification: string, appelleUneFonction: boolean][] = [
  ["reception-meteo", "12 2,5,8,11,14,17,20,23 * * *", true],
  ["calcul-conseils", "27 2,5,8,11,14,17,20,23 * * *", true],
  ["envoi-rappels", "42 2,5,8,11,14,17,20,23 * * *", true],
  ["veille-reception", "8 * * * *", true],
  ["purge-cache", "25 * * * *", false],
  ["purge-envois", "10 4 * * *", false],
  ["purge-erreurs", "48 4 * * *", false],
  ["nettoyage-journal", "55 0 * * *", false],
  ["rotation-journaux", "33 * * * *", false],
];

/** La part des passages qui échouent ; la purge des envois, plus fragile, échoue plus souvent. */
const ECHEC_D_UN_PASSAGE = 0.0015;
const ECHEC_DE_LA_PURGE_DES_ENVOIS = 0.06;

/** Les créneaux de réception de la météo (heures UTC) et le nombre de mailles servies à chacun. */
const CRENEAUX_METEO = [2, 8, 14, 20];
const MAILLES = 12;
const ECHEC_D_UNE_RECEPTION = 0.003;
/** Le rang de la période de trois semaines où sort la version 1.1. */
const PREMIERE_SORTIE = 985;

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

function parmi<T>(hasard: () => number, valeurs: readonly T[], poids: readonly number[]): T {
  let tirage = hasard() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < valeurs.length; i++) if ((tirage -= poids[i]) < 0) return valeurs[i];
  return valeurs[valeurs.length - 1];
}

/** Les instants (ms) où un travail passe, un jour UTC donné, d'après son expression « minute heure * * * ». */
function instantsDuJour(planification: string, debutDuJour: number): number[] {
  const [minute, heure] = planification.split(" ");
  const heures = heure === "*" ? Array.from({ length: 24 }, (_, h) => h) : heure.split(",").map(Number);
  return heures.map((h) => debutDuJour + h * 3_600_000 + Number(minute) * MINUTE);
}

export function genererSante(graine: number, maintenant: number): LignesSante {
  const aujourdhui = Math.floor(maintenant / JOUR);
  const jours = (garde: number) => Array.from({ length: garde + 2 }, (_, i) => aujourdhui - garde - 1 + i);
  const dansLaGarde = (instant: number, garde: number) => instant <= maintenant && instant >= maintenant - garde * JOUR;

  // Les erreurs : quelques-unes par jour ; une version sort toutes les trois semaines, l'ancienne traîne un peu.
  const erreurs: LignesSante["erreurs"] = [];
  for (const jour of jours(GARDE_ERREURS_JOURS)) {
    const hasard = generateur(graine * 7_919 + jour);
    const nombre = parmi(hasard, [0, 1, 2, 3, 4], [30, 30, 20, 12, 8]);
    for (let n = 0; n < nombre; n++) {
      const recuLe = jour * JOUR + Math.floor(hasard() * JOUR);
      // Une version mineure toutes les trois semaines, un correctif chaque semaine ; l'ancienne traîne un peu.
      const mineure = Math.max(1, Math.floor(jour / 21) - PREMIERE_SORTIE);
      const version = hasard() < 0.3 ? `1.${mineure - 1}.2` : `1.${mineure}.${Math.floor((jour % 21) / 7)}`;
      const environnement = parmi(hasard, ["production", "preview", "development"], [85, 10, 5]);
      const plateforme = hasard() < 0.7 ? "ios" : "android";
      const origine = parmi<OrigineDErreur>(hasard, ["requete", "mutation", "rendu", "promesse", "exception"], [45, 20, 15, 10, 10]);
      if (dansLaGarde(recuLe, GARDE_ERREURS_JOURS)) {
        erreurs.push({ recuLe: new Date(recuLe).toISOString(), versionApp: `${version}+${environnement}`, plateforme, origine });
      }
    }
  }

  // Les travaux planifiés et leurs passages des 30 derniers jours.
  const taches = TACHES.map(([nom, planification, appelleUneFonction]) => ({ nom, planification, appelleUneFonction }));
  const passages: LignesSante["passages"] = [];
  TACHES.forEach(([nom, planification], rang) => {
    const echec = nom === "purge-envois" ? ECHEC_DE_LA_PURGE_DES_ENVOIS : ECHEC_D_UN_PASSAGE;
    for (const jour of jours(GARDE_JOURNAUX_JOURS)) {
      for (const instant of instantsDuJour(planification, jour * JOUR)) {
        if (!dansLaGarde(instant, GARDE_JOURNAUX_JOURS)) continue;
        const hasard = generateur(graine * 104_729 + rang * 7_919 + instant / MINUTE);
        passages.push({
          nom,
          statut: hasard() < echec ? "failed" : "succeeded",
          debutLe: new Date(instant).toISOString(),
        });
      }
    }
  });

  // Les réceptions de la météo : chaque maille à chaque créneau, plus quelques demandes faites depuis l'app.
  const receptionsMeteo: LignesSante["receptionsMeteo"] = [];
  // Chaque tentative a son propre tirage : l'issue, puis le motif d'un échec.
  const issue = (instant: number, rang: number): StatutDeReception => {
    const hasard = generateur(graine * 15_485_863 + instant / MINUTE + rang * 104_729);
    if (hasard() >= ECHEC_D_UNE_RECEPTION) return "reussie";
    return parmi<StatutDeReception>(hasard, ["delai", "erreur", "abandonnee", "quota", "cle_refusee"], [40, 30, 15, 10, 5]);
  };
  for (const jour of jours(GARDE_JOURNAUX_JOURS)) {
    const hasard = generateur(graine * 15_485_863 + jour);
    for (const heure of CRENEAUX_METEO) {
      const instant = jour * JOUR + heure * 3_600_000;
      for (let maille = 0; maille < MAILLES; maille++) {
        const statut = issue(instant, maille);
        if (dansLaGarde(instant, GARDE_JOURNAUX_JOURS)) {
          receptionsMeteo.push({ origine: "planifiee", statut, demandeeLe: new Date(instant).toISOString() });
        }
      }
    }
    for (let n = Math.floor(hasard() * 6); n > 0; n--) {
      const instant = jour * JOUR + Math.floor(hasard() * JOUR);
      const statut = issue(instant, MAILLES + n);
      if (dansLaGarde(instant, GARDE_JOURNAUX_JOURS)) {
        receptionsMeteo.push({ origine: "a_la_demande", statut, demandeeLe: new Date(instant).toISOString() });
      }
    }
  }
  // Une tentative en cours au moment du relevé.
  receptionsMeteo.push({ origine: "a_la_demande", statut: "en_cours", demandeeLe: new Date(maintenant - MINUTE).toISOString() });

  // La base grossit d'un quart de mébioctet par jour.
  const tailleBaseOctets = Math.round(120 * MIO + Math.max(0, aujourdhui - 20_700) * 0.25 * MIO);

  return { erreurs, taches, passages, receptionsMeteo, tailleBaseOctets };
}
