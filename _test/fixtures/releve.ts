// Le contenu d'un relevé, pour les tests qui écrivent directement dans un dépôt. Valeurs fictives.
import type {
  AudienceEnregistree,
  ContenuDuReleve,
  MonetisationEnregistree,
  SanteEnregistree,
} from "@/data/depot-releves";

export function monetisationVide(): MonetisationEnregistree {
  return {
    chevauxAvecManquePeriode: 0,
    chevauxAvecManqueActuel: 0,
    useesSansRemplacante: 0,
    usees: 0,
    couverturesAjoutees: 0,
    couvertures: 0,
    chevauxAuPre: 0,
    chevauxTondus: 0,
    manquesParSorte: { grammage: 0, liner: 0, impermeable: 0, couvre_cou: 0 },
    manqueParGrammage: [],
    grammagesPossedes: [],
    marques: [],
    pointsCarte: [],
    ecartsParMotif: { trop_chaud: 0, trop_froid: 0, autre: 0 },
    confortParNiveau: { trop_chaud: 0, bien_chaud: 0, adapte: 0, tiede: 0, froid: 0 },
  };
}

/** Une santé technique enregistrée, fictive : deux jours d'erreurs, un de météo, deux tâches dont une en échec. */
export function santeEnregistree(): SanteEnregistree {
  return {
    tailleBaseOctets: 148_897_792,
    dernierEchecMeteo: { le: "2026-12-12T17:00:00", statut: "delai" },
    erreursParJour: [
      { jour: "2026-12-13", version: "1.3.0", plateforme: "android", origine: "rendu", nombre: 1 },
      { jour: "2026-12-14", version: "1.3.1", plateforme: "ios", origine: "requete", nombre: 2 },
    ],
    receptionsParJour: [
      { jour: "2026-12-12", statut: "delai", nombre: 1 },
      { jour: "2026-12-12", statut: "reussie", nombre: 63 },
    ],
    taches: [
      {
        nom: "meteo-receptions",
        planification: "0 3,4,9,10,15,16,21,22 * * *",
        appelleUneFonction: true,
        passages: 240,
        echecs: 0,
        dernierPassage: "2026-12-15T05:00:00",
        dernierPassageEchoue: false,
        dernierEchec: null,
      },
      {
        nom: "notifications-purge",
        planification: "21 2 * * *",
        appelleUneFonction: false,
        passages: 30,
        echecs: 1,
        dernierPassage: "2026-12-15T03:21:00",
        dernierPassageEchoue: true,
        dernierEchec: "2026-12-15T03:21:00",
      },
    ],
  };
}

/** Un relevé dont seule l'audience compte pour le test. */
export function avecAudience(audience: AudienceEnregistree): ContenuDuReleve {
  return { audience, monetisation: monetisationVide() };
}
