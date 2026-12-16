// Le contenu d'un relevé, pour les tests qui écrivent directement dans un dépôt. Valeurs fictives.
import type { AudienceEnregistree, ContenuDuReleve, MonetisationEnregistree } from "@/data/depot-releves";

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

/** Un relevé dont seule l'audience compte pour le test. */
export function avecAudience(audience: AudienceEnregistree): ContenuDuReleve {
  return { audience, monetisation: monetisationVide() };
}
