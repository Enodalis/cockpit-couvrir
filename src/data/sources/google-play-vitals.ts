// Couche données : le lecteur d'Android vitals (lot 8), par la Google Play Developer Reporting API (v1beta1). Le jeu de
// métriques errorCountMetricSet compte les rapports d'erreur reçus par jour, par type : CRASH (un plantage) et ANR (un
// blocage : l'app ne répond plus) ; les autres types sont ignorés. Les jours sont ceux de Los Angeles, seul fuseau
// quotidien de l'API. La fraîcheur du jeu de métriques dit le dernier jour couvert : un jour couvert sans rapport compte 0
// (un vrai zéro) ; sans aucun jour couvert, aucun jour n'est rendu (« Aucun rapport » pour l'écran).

import { ErreurGoogle, appelGoogle } from "../jeton-google";
import { PAGES_MAX } from "../reseau";
import { tropDePages } from "./google-play-export";

/** Un jour couvert par Android vitals (AAAA-MM-JJ, jour de Los Angeles) : ses plantages et ses blocages. */
export type JourAndroidVitals = { jour: string; plantages: number; blocages: number };

const REPORTING = "https://playdeveloperreporting.googleapis.com/v1beta1";
const FUSEAU = { id: "America/Los_Angeles" };
const TAILLE_DE_PAGE = 1000;

type DateTime = { year?: unknown; month?: unknown; day?: unknown };
type Ligne = {
  startTime?: DateTime;
  dimensions?: { dimension?: unknown; stringValue?: unknown }[];
  metrics?: { metric?: unknown; decimalValue?: { value?: unknown } }[];
};

const illisible = () => new ErreurGoogle("forme_inattendue", undefined, "Une réponse d'Android vitals est illisible.");

function jourDe(d: DateTime | undefined): string {
  const [a, m, j] = [d?.year, d?.month, d?.day].map(Number);
  if (![a, m, j].every(Number.isInteger)) throw illisible();
  return `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`;
}

const decaler = (jour: string, n: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const enDateTime = (jour: string) => {
  const [year, month, day] = jour.split("-").map(Number);
  return { year, month, day, timeZone: FUSEAU };
};

/** Lit les `jours` derniers jours couverts par Android vitals. */
export async function lireAndroidVitals({
  paquet,
  jeton: obtenir,
  fetch: f,
  jours = 30,
}: {
  paquet: string;
  jeton: () => Promise<string>;
  fetch: typeof fetch;
  jours?: number;
}): Promise<{ jours: JourAndroidVitals[] }> {
  const jeton = await obtenir();
  const racine = `${REPORTING}/apps/${encodeURIComponent(paquet)}/errorCountMetricSet`;

  // La fraîcheur : `latestEndTime` est la fin, exclue, du dernier jour couvert.
  const description = (await (await appelGoogle(f, racine, jeton)).json()) as {
    freshnessInfo?: { freshnesses?: { aggregationPeriod?: unknown; latestEndTime?: DateTime }[] };
  };
  const quotidien = description.freshnessInfo?.freshnesses?.find((x) => x.aggregationPeriod === "DAILY");
  if (!quotidien?.latestEndTime) return { jours: [] };
  const fin = jourDe(quotidien.latestEndTime);
  const debut = decaler(fin, -jours);

  const parJour = new Map<string, JourAndroidVitals>();
  for (let j = debut; j < fin; j = decaler(j, 1)) parJour.set(j, { jour: j, plantages: 0, blocages: 0 });

  let page: string | undefined;
  let pages = 0;
  do {
    if (++pages > PAGES_MAX) throw tropDePages();
    const corps = {
      timelineSpec: { aggregationPeriod: "DAILY", startTime: enDateTime(debut), endTime: enDateTime(fin) },
      dimensions: ["reportType"],
      metrics: ["errorReportCount"],
      pageSize: TAILLE_DE_PAGE,
      ...(page ? { pageToken: page } : {}),
    };
    const reponse = (await (
      await appelGoogle(f, `${racine}:query`, jeton, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corps),
      })
    ).json()) as { rows?: Ligne[]; nextPageToken?: unknown };
    for (const ligne of reponse.rows ?? []) {
      const type = ligne.dimensions?.find((d) => d.dimension === "reportType")?.stringValue;
      if (type !== "CRASH" && type !== "ANR") continue;
      const valeur = Number(ligne.metrics?.find((m) => m.metric === "errorReportCount")?.decimalValue?.value);
      if (!Number.isFinite(valeur)) throw illisible();
      const jour = parJour.get(jourDe(ligne.startTime));
      if (!jour) continue;
      if (type === "CRASH") jour.plantages += valeur;
      else jour.blocages += valeur;
    }
    page = typeof reponse.nextPageToken === "string" && reponse.nextPageToken ? reponse.nextPageToken : undefined;
  } while (page);

  return { jours: [...parJour.values()] };
}
