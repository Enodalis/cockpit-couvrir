// Réponses fictives de Cloud Storage pour l'export de la Play Console (les rapports groupés), écrites à la main à la forme
// des vraies : la liste des objets du bucket (JSON), puis des CSV mensuels. Le vrai bucket les sert en UTF-16 ; les
// tests les encodent ainsi au moment de les servir. Paquet et bucket fictifs : aucun identifiant réel.

export const PAQUET = "com.example.cockpit";
export const BUCKET = "pubsite_prod_rev_exemple";

/** Les noms des fichiers d'un mois, tels que la Play Console les range. */
const fichiers = (mois: string) => [
  `stats/installs/installs_${PAQUET}_${mois}_overview.csv`,
  `stats/installs/installs_${PAQUET}_${mois}_country.csv`,
  `stats/store_performance/store_performance_${PAQUET}_${mois}_country.csv`,
  `stats/store_performance/store_performance_${PAQUET}_${mois}_traffic_source.csv`,
];

/** Le contenu du bucket : deux mois lus, et un mois plus ancien, hors de la fenêtre. */
export const OBJETS = [...fichiers("202608"), ...fichiers("202611"), ...fichiers("202612")];

const ENTETE_INSTALLATIONS =
  "Date,Package Name,Current Device Installs,Installs on active devices,Daily Device Installs,Daily Device Uninstalls," +
  "Daily Device Upgrades,Current User Installs,Total User Installs,Daily User Installs,Daily User Uninstalls";

const ENTETE_FICHE =
  "Date,Package name,Country,Store listing acquisitions,Store listing visitors,Store listing conversion rate";

/** Les CSV servis, par nom d'objet. Les colonnes que le cockpit ne lit pas portent des valeurs quelconques. */
export const CSV: Record<string, string> = {
  [`stats/installs/installs_${PAQUET}_202611_overview.csv`]: [
    ENTETE_INSTALLATIONS,
    `2026-11-29,${PAQUET},40,38,3,0,1,39,52,2,0`,
    `2026-11-30,${PAQUET},41,39,2,1,0,40,54,1,1`,
    "",
  ].join("\r\n"),
  [`stats/installs/installs_${PAQUET}_202612_overview.csv`]: [
    ENTETE_INSTALLATIONS,
    `2026-12-01,${PAQUET},44,41,4,1,2,43,58,4,1`,
    `2026-12-02,${PAQUET},45,42,1,0,0,44,59,0,0`,
    "",
  ].join("\r\n"),
  [`stats/store_performance/store_performance_${PAQUET}_202611_country.csv`]: [
    ENTETE_FICHE,
    `2026-11-29,${PAQUET},FR,2,9,22.22%`,
    `2026-11-29,${PAQUET},BE,0,2,0.00%`,
    `2026-11-30,${PAQUET},FR,1,6,16.67%`,
    "",
  ].join("\r\n"),
  [`stats/store_performance/store_performance_${PAQUET}_202612_country.csv`]: [
    ENTETE_FICHE,
    `2026-12-01,${PAQUET},FR,3,11,27.27%`,
    `2026-12-01,${PAQUET},"Other",1,3,33.33%`,
    `2026-12-02,${PAQUET},FR,0,4,0.00%`,
    "",
  ].join("\r\n"),
};

/** Ce que le lecteur doit en tirer, jour par jour : les pays additionnés, les autres fichiers ignorés. */
export const JOURS_ATTENDUS = [
  { jour: "2026-11-29", installations: 2, vuesFiche: 11, installationsDepuisFiche: 2 },
  { jour: "2026-11-30", installations: 1, vuesFiche: 6, installationsDepuisFiche: 1 },
  { jour: "2026-12-01", installations: 4, vuesFiche: 14, installationsDepuisFiche: 4 },
  { jour: "2026-12-02", installations: 0, vuesFiche: 4, installationsDepuisFiche: 0 },
];
