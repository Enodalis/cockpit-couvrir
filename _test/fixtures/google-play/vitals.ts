// Réponses fictives d'Android vitals (Google Play Developer Reporting API, v1beta1), écrites à la main à la forme des
// vraies : la description du jeu de métriques errorCountMetricSet (sa fraîcheur), puis les pages de sa requête. Les jours
// sont ceux de Los Angeles, seul fuseau quotidien de l'API.

const LA = { id: "America/Los_Angeles" };
const jour = (year: number, month: number, day: number) => ({ year, month, day, timeZone: LA });

/** La fraîcheur : le jour quotidien le plus récent se termine le 15 déc. à 00:00, donc Android vitals couvre jusqu'au 14. */
export const FRAICHEUR = {
  name: "apps/com.example.cockpit/errorCountMetricSet",
  freshnessInfo: {
    freshnesses: [
      { aggregationPeriod: "HOURLY", latestEndTime: { year: 2026, month: 12, day: 15, hours: 6, timeZone: { id: "UTC" } } },
      { aggregationPeriod: "DAILY", latestEndTime: jour(2026, 12, 15) },
    ],
  },
};

/** Un jeu de métriques sans aucun jour publié : l'app n'a pas encore de données. */
export const FRAICHEUR_VIDE = { name: "apps/com.example.cockpit/errorCountMetricSet", freshnessInfo: {} };

const ligne = (d: number, type: string, n: string) => ({
  aggregationPeriod: "DAILY",
  startTime: jour(2026, d > 15 ? 11 : 12, d),
  dimensions: [{ dimension: "reportType", stringValue: type }],
  metrics: [{ metric: "errorReportCount", decimalValue: { value: n } }],
});

/** Deux pages : des plantages, un blocage, et une erreur non fatale que le cockpit ignore. */
export const PAGES = [
  { rows: [ligne(16, "CRASH", "2"), ligne(3, "CRASH", "1"), ligne(3, "ANR", "1")], nextPageToken: "page-2" },
  { rows: [ligne(14, "CRASH", "3"), ligne(10, "NON_FATAL", "7")] },
];
