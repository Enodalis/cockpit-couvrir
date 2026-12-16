"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { entier, jourCourt } from "@/components/format";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

/** Une série, dans l'ordre fixe de la palette des séries. */
type Serie = { cle: string; nom: string; couleur: "serie-1" | "serie-2" | "serie-3" | "serie-4" };

const CARRES: Record<Serie["couleur"], string> = {
  "serie-1": "bg-serie-1",
  "serie-2": "bg-serie-2",
  "serie-3": "bg-serie-3",
  "serie-4": "bg-serie-4",
};

type Props = {
  titre: string;
  sousTitre: string;
  /** La provenance en cas d'incident, sous le sous-titre (design system, « Graphiques »). */
  note?: ReactNode;
  series: Serie[];
  /** Un jour (AAAA-MM-JJ) et sa valeur pour chaque série, du plus ancien au plus récent. */
  jours: { jour: string; valeurs: Record<string, number> }[];
};

/**
 * Des barres verticales par jour, empilées quand il y a plusieurs séries : trop de barres pour écrire leurs valeurs,
 * donc un axe vertical et une infobulle (design system, « Graphiques »). Une légende dès deux séries, au-dessus du
 * tracé. Immobile. Ses valeurs sont aussi écrites en texte pour le lecteur d'écran.
 */
export function GraphiqueParJour({ titre, sousTitre, note, series, jours }: Props) {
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
      {series.length > 1 ? (
        <ul className="mt-2 flex flex-wrap gap-4 text-sm text-brume" aria-hidden="true">
          {series.map((s) => (
            <li key={s.cle} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-xs", CARRES[s.couleur])} />
              {s.nom}
            </li>
          ))}
        </ul>
      ) : null}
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
          <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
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
