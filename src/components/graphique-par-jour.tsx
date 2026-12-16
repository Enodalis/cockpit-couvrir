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
  /** Un jour (AAAA-MM-JJ) et sa valeur pour chaque série, du plus ancien au plus récent. */
  jours: { jour: string; valeurs: Record<string, number> }[];
  /** La légende, même pour une seule série quand sa couleur dit une entité (une plateforme) : dès deux séries sinon. */
  legende?: boolean;
};

/**
 * Des barres verticales par jour, empilées quand il y a plusieurs séries : trop de barres pour écrire leurs valeurs,
 * donc un axe vertical et une infobulle (design system, « Graphiques »). Une légende dès deux séries, au-dessus du
 * tracé. Immobile. Ses valeurs sont aussi écrites en texte pour le lecteur d'écran.
 */
export function GraphiqueParJour({ titre, sousTitre, note, series, jours, legende = series.length > 1 }: Props) {
  const config = Object.fromEntries(
    series.map((s) => [s.cle, { label: s.nom, color: `var(--${s.couleur})` }]),
  ) satisfies ChartConfig;
  const donnees = jours.map((j) => ({ libelle: jourCourt(j.jour), ...j.valeurs }));
  const derniere = series.length - 1;
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      {legende ? <Legende series={series} /> : null}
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
          <ChartTooltip cursor={{ fill: "var(--nuit-survol)" }} content={<ChartTooltipContent indicator="dot" />} />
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
          <li key={j.jour}>
            {`${jourCourt(j.jour)} : ${
              series.length > 1
                ? series.map((s) => `${s.nom} ${entier(j.valeurs[s.cle] ?? 0)}`).join(", ")
                : entier(j.valeurs[series[0]?.cle] ?? 0)
            }`}
          </li>
        ))}
      </ul>
    </figure>
  );
}
