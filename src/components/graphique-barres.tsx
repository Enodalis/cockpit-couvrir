"use client";

import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Rectangle, XAxis, YAxis } from "recharts";
import { entier } from "@/components/format";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

type Props = {
  titre: string;
  sousTitre: string;
  /** La provenance en cas d'incident, sous le sous-titre (design system, « Graphiques »). */
  note?: ReactNode;
  /**
   * `couleur` : la couleur de la barre, pour un graphique d'états de confort (l'échelle d'état, `var(--…)`) ; sans
   * elle, la série prend `serie-1`.
   */
  donnees: { libelle: string; valeur: number; couleur?: string }[];
  /** Le nom de la valeur dans l'infobulle (« Couvertures »). */
  nomDeLaValeur: string;
  /**
   * Peu de barres : la valeur est écrite au-dessus de chacune, sans axe ni infobulle. Sinon : un axe vertical et une
   * infobulle au survol (design system, « Graphiques »).
   */
  valeursEcrites: boolean;
};

/** Une graduation de l'axe horizontal ; un libellé composé passe sur deux lignes quand la place manque. */
function Graduation(props: {
  x?: number;
  y?: number;
  payload?: { value: string };
  width?: number;
  visibleTicksCount?: number;
}) {
  const { x = 0, y = 0, payload, width = 0, visibleTicksCount = 1 } = props;
  const libelle = payload?.value ?? "";
  const place = width / Math.max(visibleTicksCount, 1);
  const coupure = libelle.indexOf("-");
  const lignes = place < 80 && coupure > 0 ? [libelle.slice(0, coupure + 1), libelle.slice(coupure + 1)] : [libelle];
  return (
    <text x={x} y={y + 12} textAnchor="middle" fill="var(--brume)" fontSize={12}>
      {lignes.map((ligne, i) => (
        <tspan key={ligne} x={x} dy={i === 0 ? 0 : 14}>
          {ligne}
        </tspan>
      ))}
    </text>
  );
}

/**
 * Un graphique en barres verticales d'une seule série (serie-1, ou la couleur de chaque état), dans sa carte, immobile (design system,
 * « Mouvement »). Ses valeurs sont aussi écrites en
 * texte pour le lecteur d'écran : c'est la vue tableau du graphique.
 */
export function GraphiqueBarres({ titre, sousTitre, note, donnees, nomDeLaValeur, valeursEcrites }: Props) {
  const config = { valeur: { label: nomDeLaValeur, color: "var(--serie-1)" } } satisfies ChartConfig;
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      <ChartContainer config={config} className="mt-3 aspect-auto h-52 w-full" aria-hidden="true">
        <BarChart data={donnees} margin={{ top: valeursEcrites ? 20 : 8, right: 0, bottom: 8, left: 0 }}>
          {valeursEcrites ? null : <CartesianGrid vertical={false} stroke="var(--nuit-trait)" />}
          <XAxis
            dataKey="libelle"
            interval={valeursEcrites ? 0 : "preserveStartEnd"}
            minTickGap={8}
            tickLine={false}
            axisLine={valeursEcrites ? { stroke: "var(--nuit-trait)" } : false}
            tick={<Graduation />}
          />
          {valeursEcrites ? null : (
            <YAxis
              width={36}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tick={{ fill: "var(--brume)", fontSize: 12, fontFamily: "var(--font-archivo)" }}
            />
          )}
          {valeursEcrites ? null : (
            <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
          )}
          <Bar
            dataKey="valeur"
            fill="var(--color-valeur)"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
            isAnimationActive={false}
            // Recharts écarte une barre de hauteur nulle, et son étiquette avec, sauf quand la forme est donnée : une
            // valeur écrite reste écrite, « 0 » compris (design system, « Graphiques »).
            shape={valeursEcrites ? <Rectangle /> : undefined}
          >
            {donnees.map((d) => (
              <Cell key={d.libelle} fill={d.couleur ?? "var(--color-valeur)"} />
            ))}
            {valeursEcrites ? (
              <LabelList
                dataKey="valeur"
                position="top"
                fill="var(--foin)"
                fontSize={13}
                fontWeight={600}
                fontFamily="var(--font-archivo)"
              />
            ) : null}
          </Bar>
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {donnees.map((d) => (
          <li key={d.libelle}>{`${d.libelle} : ${entier(d.valeur)}`}</li>
        ))}
      </ul>
    </figure>
  );
}
