"use client";

import { type ReactNode, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Rectangle, XAxis, YAxis } from "recharts";
import { entier } from "@/components/format";
import { Legende, type SerieDeLegende } from "@/components/legende";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

/** Une barre : son libellé, sa valeur (le total d'une pile), et, empilée, la valeur de chaque série. */
type Donnee = {
  libelle: string;
  valeur: number;
  /**
   * La couleur de la barre (`var(--…)`) : sa couleur de catégorie, son pas de rampe ou son état (design system,
   * « Graphiques · Couleurs ») ; sans elle, `serie-1`.
   */
  couleur?: string;
  /** Empilée : la valeur de chaque série, par clé. */
  valeurs?: Record<string, number>;
};

type Props = {
  titre: string;
  sousTitre: string;
  /** La provenance en cas d'incident, sous le sous-titre (design system, « Graphiques »). */
  note?: ReactNode;
  donnees: Donnee[];
  /** Le nom de la valeur dans l'infobulle (« Couvertures »). */
  nomDeLaValeur: string;
  /**
   * Peu de barres : la valeur est écrite au-dessus de chacune, sans axe. Sinon : un axe vertical et une infobulle au
   * survol (design system, « Graphiques »).
   */
  valeursEcrites: boolean;
  /**
   * Empilées par série (lot 11 : les erreurs par plateforme) : le total reste écrit au-dessus de la pile, la répartition
   * se lit dans l'infobulle et la légende nomme les séries.
   */
  series?: SerieDeLegende[];
};

/** L'opacité d'une barre au survol : la barre survolée reste, les autres passent à 0,4 (lot 11). */
const opacite = (actif: number | null, i: number) => (actif === null || actif === i ? 1 : 0.4);

/** Une graduation de l'axe horizontal ; un libellé composé ou de deux mots passe sur deux lignes quand la place manque. */
function Graduation(props: {
  x?: number;
  y?: number;
  payload?: { value: string };
  index?: number;
  width?: number;
  visibleTicksCount?: number;
  /** La barre survolée : son libellé passe en foin. */
  actif?: number | null;
}) {
  const { x = 0, y = 0, payload, index, width = 0, visibleTicksCount = 1, actif = null } = props;
  const libelle = payload?.value ?? "";
  const place = width / Math.max(visibleTicksCount, 1);
  // Un libellé composé (« Couvre-cou ») ou de deux mots (« Trop chaud ») passe sur deux lignes quand la place manque.
  const tiret = libelle.indexOf("-");
  const espace = libelle.indexOf(" ");
  const lignes =
    place >= 80
      ? [libelle]
      : tiret > 0
        ? [libelle.slice(0, tiret + 1), libelle.slice(tiret + 1)]
        : espace > 0
          ? [libelle.slice(0, espace), libelle.slice(espace + 1)]
          : [libelle];
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fill={actif !== null && actif === index ? "var(--foin)" : "var(--brume)"}
      fontSize={12}
    >
      {lignes.map((ligne, i) => (
        <tspan key={ligne} x={x} dy={i === 0 ? 0 : 14}>
          {ligne}
        </tspan>
      ))}
    </text>
  );
}

/** Ce que le lecteur d'écran lit d'une barre : « Requête : 24 (iOS 17, Android 7) ». */
function enTexte(d: Donnee, series: SerieDeLegende[] | undefined): string {
  const detail = series ? ` (${series.map((s) => `${s.nom} ${entier(d.valeurs?.[s.cle] ?? 0)}`).join(", ")})` : "";
  return `${d.libelle} : ${entier(d.valeur)}${detail}`;
}

/**
 * Un graphique en barres verticales, dans sa carte, immobile (design system, « Mouvement »). Chaque barre prend la
 * couleur qu'on lui donne (catégorie, rampe ou état), ou `serie-1`. Au survol, la barre survolée reste et les autres
 * s'atténuent ; un graphique à axe pose une bande derrière la colonne et ouvre l'infobulle. Ses valeurs sont aussi
 * écrites en texte pour le lecteur d'écran : c'est la vue tableau du graphique.
 */
export function GraphiqueBarres({ titre, sousTitre, note, donnees, nomDeLaValeur, valeursEcrites, series }: Props) {
  const [actif, setActif] = useState<number | null>(null);
  const config = (
    series
      ? Object.fromEntries(series.map((s) => [s.cle, { label: s.nom, color: `var(--${s.couleur})` }]))
      : { valeur: { label: nomDeLaValeur, color: "var(--serie-1)" } }
  ) satisfies ChartConfig;
  const lignes = donnees.map((d) => ({ libelle: d.libelle, valeur: d.valeur, couleur: d.couleur, ...d.valeurs }));
  const survol = {
    onMouseEnter: (_: unknown, i: number) => setActif(i),
    onMouseLeave: () => setActif(null),
  };
  const etiquette = (
    <LabelList
      dataKey="valeur"
      position="top"
      fill="var(--foin)"
      fontSize={13}
      fontWeight={600}
      fontFamily="var(--font-archivo)"
    />
  );
  const derniere = (series?.length ?? 1) - 1;
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      {series ? <Legende series={series} /> : null}
      <ChartContainer config={config} className="mt-3 aspect-auto h-52 w-full" aria-hidden="true">
        <BarChart data={lignes} margin={{ top: valeursEcrites ? 20 : 8, right: 0, bottom: 8, left: 0 }}>
          {valeursEcrites ? null : <CartesianGrid vertical={false} stroke="var(--nuit-trait)" />}
          <XAxis
            dataKey="libelle"
            interval={valeursEcrites ? 0 : "preserveStartEnd"}
            minTickGap={8}
            tickLine={false}
            axisLine={valeursEcrites ? { stroke: "var(--nuit-trait)" } : false}
            tick={<Graduation actif={actif} />}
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
          {valeursEcrites && !series ? null : (
            <ChartTooltip
              cursor={valeursEcrites ? false : { fill: "var(--nuit-survol)" }}
              content={<ChartTooltipContent indicator="dot" />}
            />
          )}
          {series ? (
            series.map((s, j) => (
              <Bar
                key={s.cle}
                dataKey={s.cle}
                stackId="pile"
                fill={`var(--color-${s.cle})`}
                radius={j === derniere ? [4, 4, 0, 0] : 0}
                maxBarSize={40}
                isAnimationActive={false}
                // Une valeur nulle garde sa forme : le total reste écrit en haut de la pile.
                shape={<Rectangle />}
                {...survol}
              >
                {lignes.map((d, i) => (
                  <Cell
                    key={d.libelle}
                    fillOpacity={opacite(actif, i)}
                    className="transition-[fill-opacity] duration-120 motion-reduce:transition-none"
                  />
                ))}
                {j === derniere && valeursEcrites ? etiquette : null}
              </Bar>
            ))
          ) : (
            <Bar
              dataKey="valeur"
              fill="var(--color-valeur)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
              // Recharts écarte une barre de hauteur nulle, et son étiquette avec, sauf quand la forme est donnée : une
              // valeur écrite reste écrite, « 0 » compris (design system, « Graphiques »).
              shape={valeursEcrites ? <Rectangle /> : undefined}
              {...survol}
            >
              {donnees.map((d, i) => (
                <Cell
                  key={d.libelle}
                  fill={d.couleur ?? "var(--color-valeur)"}
                  fillOpacity={valeursEcrites ? opacite(actif, i) : 1}
                  className="transition-[fill-opacity] duration-120 motion-reduce:transition-none"
                />
              ))}
              {valeursEcrites ? etiquette : null}
            </Bar>
          )}
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {donnees.map((d) => (
          <li key={d.libelle}>{enTexte(d, series)}</li>
        ))}
      </ul>
    </figure>
  );
}
