// Des réponses du rôle du cockpit, écrites à la main à la forme que rend le client `postgres` : instants en `Date`,
// `bigint` en texte, `jsonb` déjà lu. Fictives : identifiants inventés, aucune ligne copiée d'une vraie réponse.

const instant = (iso: string) => new Date(iso);

/** Les lignes rendues pour chaque requête du lecteur, par son nom. */
export const REPONSES: Record<string, Record<string, unknown>[]> = {
  comptes: [
    { id: "compte-a", created_at: instant("2026-09-01T08:00:00.000Z") },
    { id: "compte-b", created_at: instant("2026-12-10T19:30:00.000Z") },
  ],
  chevaux: [
    { id: "cheval-1", user_id: "compte-a", mode_de_vie: "pre", coupe: "partielle" },
    { id: "cheval-2", user_id: "compte-b", mode_de_vie: "box", coupe: "pas_de_tonte" },
  ],
  jetons: [{ user_id: "compte-a", actives: true }],
  envois: [{ id: "envoi-1", user_id: "compte-a", groupe: "groupe-1", reel: true, passe_le: instant("2026-12-14T07:00:00.000Z") }],
  evaluations: [{ id: "eval-1", user_id: "compte-a", confort: "adapte", repondu_le: instant("2026-12-13T18:00:00.000Z") }],
  ecarts: [{ id: "ecart-1", user_id: "compte-b", motif: "trop_froid", repondu_le: instant("2026-12-12T07:15:00.000Z") }],
  changementsPorte: [{ id: "porte-1", user_id: "compte-a", origine: "choix", porte_le: instant("2026-12-14T06:30:00.000Z") }],
  couvertures: [
    {
      id: "couv-1",
      user_id: "compte-a",
      grammage: 150,
      polaire: false,
      type: "normale",
      impermeable: true,
      usee: true,
      retiree_le: null,
      marque: "horseware",
      cree_le: instant("2026-09-02T10:00:00.000Z"),
    },
    {
      id: "couv-2",
      user_id: "compte-b",
      grammage: null,
      polaire: true,
      type: "normale",
      impermeable: false,
      usee: false,
      retiree_le: instant("2026-12-01T09:00:00.000Z"),
      marque: null,
      cree_le: instant("2026-12-11T10:00:00.000Z"),
    },
  ],
  liners: [{ id: "liner-1", user_id: "compte-a", couverture_id: "couv-1", grammage: 100, retiree_le: null }],
  conseils: [
    {
      id: "conseil-1",
      user_id: "compte-a",
      cheval_id: "cheval-1",
      jour_vise: "2026-12-15",
      calculee_le: instant("2026-12-15T03:15:00.000Z"),
      // Comme l'app l'écrit : des clés que le cockpit ne lit pas (pour, etat, coupe), et une mention qu'il ignore.
      mentions: [
        { mention: "trop_loin", pour: "tenue", etat: "froid", manque: { grammes: 200, coupe: "normale", impermeable: true, liner: { grammes: 100, couverture: "couv-1" } } },
        { mention: "trop_loin", pour: "sortie", etat: "tiede" },
        { mention: "non_impermeable", pour: "tenue", manque: { grammes: 150, coupe: "normale", impermeable: true } },
        { mention: "couvre_cou_manquant", pour: "tenue", grammes: 150 },
        { mention: "usee", pour: "tenue" },
        { mention: "inconnue_du_cockpit", pour: "tenue" },
      ],
    },
    { id: "conseil-2", user_id: "compte-b", cheval_id: "cheval-2", jour_vise: "2026-12-14", calculee_le: instant("2026-12-14T03:15:00.000Z"), mentions: null },
  ],
  lieux: [{ id: "lieu-1", user_id: "compte-a", code_insee: "60141", nom: "Chantilly", latitude: 49.194, longitude: 2.471 }],
  erreurs: [{ recu_le: instant("2026-12-14T12:00:00.000Z"), version_app: "1.3.1+production", plateforme: "ios", origine: "requete" }],
  taches: [{ jobname: "reception-meteo", schedule: "12 2,5,8,11,14,17,20,23 * * *", appelle_une_fonction: false }],
  passages: [{ jobname: "reception-meteo", status: "failed", start_time: instant("2026-12-14T03:00:00.000Z") }],
  receptionsMeteo: [{ statut: "delai", origine: "planifiee", demandee_le: instant("2026-12-14T04:00:00.000Z") }],
  taille: [{ octets: "148897792" }],
};
