"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { entier, jourCourt } from "@/components/format";
import { Legende, type SerieDeLegende } from "@/components/legende";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

/** Une série, avec sa couleur fixe (la couleur suit l'entité, jamais son rang). */
type Serie = SerieDeLegende;

type Props = {
  titre: string;
  sousTitre: string;
  /** La provenance en cas d'incident, sous le sous-titre (design system, « Graphiques »). */
  note?: ReactNode;
  series: Serie[];
  /**
   * Un jour (AAAA-MM-JJ) et sa valeur pour chaque série, du plus ancien au plus récent ; `total`, celui que donne le
   * service quand le graphique additionne ses séries (null : le jour n'a pas de valeur).
   */
  jours: { jour: string; valeurs: Record<string, number>; total?: number | null }[];
  /** La légende, même pour une seule série quand sa couleur dit une entité (une plateforme) : dès deux séries sinon. */
  legende?: boolean;
  /** Des noms écrits dans la légende sans carré : une série qui garde sa place sans rien tracer (lot 7). */
  legendeSansCouleur?: string[];
  /** Le nom du total du jour, écrit en titre de l'infobulle et dans le texte du lecteur d'écran (lot 7). */
  nomDuTotal?: { un: string; plusieurs: string };
};

/** « 12 installations », « 1 installation ». */
const ecrireTotal = (total: number, nom: { un: string; plusieurs: string }) =>
  `${entier(total)} ${total > 1 ? nom.plusieurs : nom.un}`;

/**
 * Des barres verticales par jour, empilées quand il y a plusieurs séries : trop de barres pour écrire leurs valeurs,
 * donc un axe vertical et une infobulle (design system, « Graphiques »). Une légende dès deux séries, au-dessus du
 * tracé. Immobile. Ses valeurs sont aussi écrites en texte pour le lecteur d'écran.
 */
export function GraphiqueParJour({
  titre,
  sousTitre,
  note,
  series,
  jours,
  legende = series.length > 1,
  legendeSansCouleur = [],
  nomDuTotal,
}: Props) {
  const config = Object.fromEntries(
    series.map((s) => [s.cle, { label: s.nom, color: `var(--${s.couleur})` }]),
  ) satisfies ChartConfig;
  const donnees = jours.map((j) => ({ libelle: jourCourt(j.jour), total: j.total ?? null, ...j.valeurs }));
  // Le titre de l'infobulle : le jour, et son total quand le graphique additionne ses séries.
  const titreDuJour = nomDuTotal
    ? (libelle: unknown, contenu: readonly { payload?: { total?: number | null } }[]) => {
        const total = contenu[0]?.payload?.total;
        return typeof total === "number" ? `${libelle} · ${ecrireTotal(total, nomDuTotal)}` : String(libelle);
      }
    : undefined;
  /** Le texte d'un jour pour le lecteur d'écran. */
  const texteDuJour = (j: Props["jours"][number]) => {
    const parSerie = series.map((s) => `${s.nom} ${entier(j.valeurs[s.cle] ?? 0)}`).join(", ");
    if (!nomDuTotal) return series.length > 1 ? parSerie : entier(j.valeurs[series[0]?.cle] ?? 0);
    if (typeof j.total !== "number") return "aucun rapport";
    return `${ecrireTotal(j.total, nomDuTotal)}${series.length > 1 ? ` (${parSerie})` : ""}`;
  };
  const derniere = series.length - 1;
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      {legende ? <Legende series={series} sansCouleur={legendeSansCouleur} /> : null}
      <ChartContainer config={config} className="mt-3 aspect-auto h-52 w-full" aria-hidden="true">
        <BarChart data={donnees} margin={{ top: 8, right: 0, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--nuit-trait)" />
          <XAxis
            dataKey="libelle"
            interval="preserveStartEnd"
            minTickGap={24}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--brume)", fontSize: 12, fontFamily: "var(--font-archivo)" }}
          />
          <YAxis
            width={28}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: "var(--brume)", fontSize: 12, fontFamily: "var(--font-archivo)" }}
          />
          {/* Au survol, une bande nuit-survol derrière la colonne du jour, et l'infobulle (lot 11). */}
          <ChartTooltip cursor={{ fill: "var(--nuit-survol)" }} content={<ChartTooltipContent indicator="dot" labelFormatter={titreDuJour} />} />
          {series.map((s, i) => (
            <Bar
              key={s.cle}
              dataKey={s.cle}
              stackId="jour"
              fill={`var(--color-${s.cle})`}
              radius={i === derniere ? [4, 4, 0, 0] : 0}
              maxBarSize={20}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {jours.map((j) => (
          <li key={j.jour}>{`${jourCourt(j.jour)} : ${texteDuJour(j)}`}</li>
        ))}
      </ul>
    </figure>
  );
}
