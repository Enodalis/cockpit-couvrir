"use client";

import { type ReactNode, useState, useSyncExternalStore } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis, usePlotArea } from "recharts";
import { entier, jourCourt } from "@/components/format";
import { CARRES, Legende, type SerieDeLegende } from "@/components/legende";
import { couleur, type JetonDeGraphique } from "@/components/libelles";
import { echelleDesComptes, pointsDuTrace } from "@/components/trace";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import type { PointDEvolution } from "@/services/evolution";

/** Une courbe : son nom (légende, infobulle), sa mention (« approché »), son nom court (au bout) et ses points. */
export type Courbe = {
  cle: string;
  nom: string;
  mention?: string;
  court: string;
  couleur: JetonDeGraphique;
  /** Les jours de la période depuis le début de l'historique, du plus ancien au jour du dernier relevé. */
  points: PointDEvolution[];
};

type Props = {
  titre: string;
  sousTitre: string;
  /** La provenance en cas d'incident, sous le sous-titre (design system, « Graphiques »). */
  note?: ReactNode;
  /** La période choisie, en jours : l'axe horizontal. */
  periode: number;
  courbes: Courbe[];
};

/** Une ligne de données du graphique : un jour, sa place sur l'axe de la période, et la valeur de chaque courbe. */
type Ligne = { x: number; jour: string } & Record<string, number | string | null>;

/** Le jour à `decalage` jours de `jour` (AAAA-MM-JJ), pour nommer une graduation de l'axe. */
function decaler(jour: string, decalage: number): string {
  const [a, m, j] = jour.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + decalage)).toISOString().slice(0, 10);
}

/**
 * L'infobulle du graphique des comptes (design system, « Graphiques · Infobulle ») : le jour survolé, puis une ligne par
 * courbe dans l'ordre de la légende (le carré de sa couleur, son nom en brume, sa valeur en Archivo 600 foin).
 */
export function InfobulleDesComptes({
  active,
  payload,
  series,
}: {
  active?: boolean;
  payload?: readonly { payload?: Record<string, unknown> }[];
  series: SerieDeLegende[];
}) {
  const ligne = payload?.[0]?.payload;
  if (!active || !ligne) return null;
  const valeurs = series.filter((s) => typeof ligne[s.cle] === "number");
  if (valeurs.length === 0) return null;
  return (
    <div className="min-w-44 rounded-lg border border-nuit-trait bg-nuit-haute px-3 py-2 text-sm">
      <p className="mb-1 font-medium text-foin">{jourCourt(String(ligne.jour))}</p>
      {valeurs.map((s) => (
        <p key={s.cle} className="flex items-center justify-between gap-4 whitespace-nowrap text-brume">
          <span className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-xs", CARRES[s.couleur])} />
            {s.nom}
          </span>
          <span className="font-chiffre font-semibold text-foin tabular-nums">{entier(Number(ligne[s.cle]))}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * Le bout de chaque courbe : son nom court (Inter 12 brume) et sa dernière valeur (Archivo 600 13 foin), sur une ligne
 * sur PC, deux sur le téléphone ; les bouts s'écartent pour ne pas se chevaucher. C'est la seule valeur écrite sur une
 * courbe. Dessiné dans le tracé, à partir de sa zone (`usePlotArea`) et de l'échelle donnée au graphique.
 */
function BoutsDesCourbes({
  bouts,
  max,
  periode,
  large,
  enAvant,
}: {
  bouts: { cle: string; court: string; x: number; valeur: number }[];
  max: number;
  periode: number;
  large: boolean;
  enAvant: string | null;
}) {
  const zone = usePlotArea();
  if (!zone) return null;
  const ecart = large ? 16 : 30;
  const places = bouts
    .map((b) => ({
      ...b,
      px: zone.x + (periode <= 1 ? zone.width : (b.x / (periode - 1)) * zone.width) + 10,
      py: zone.y + zone.height * (1 - b.valeur / max),
    }))
    .sort((a, b) => a.py - b.py);
  for (let i = 1; i < places.length; i++) {
    if (places[i].py - places[i - 1].py < ecart) places[i].py = places[i - 1].py + ecart;
  }
  return (
    <g>
      {places.map((b) => (
        <text
          key={b.cle}
          x={b.px}
          y={large ? b.py + 4 : b.py - 2}
          fontSize={12}
          fill="var(--brume)"
          opacity={enAvant === null || enAvant === b.cle ? 1 : 0.3}
          className="transition-opacity duration-120 motion-reduce:transition-none"
        >
          {large ? `${b.court} ` : b.court}
          <tspan
            x={large ? undefined : b.px}
            dy={large ? 0 : 15}
            fontSize={13}
            fontWeight={600}
            fontFamily="var(--font-archivo)"
            fill="var(--foin)"
          >
            {entier(b.valeur)}
          </tspan>
        </text>
      ))}
    </g>
  );
}

/** Le PC ou le téléphone (640 px, la grille du design system) : les bouts des courbes tiennent sur une ou deux lignes. */
const LARGE = "(min-width: 640px)";
function abonner(rappel: () => void): () => void {
  const requete = window.matchMedia?.(LARGE);
  requete?.addEventListener("change", rappel);
  return () => requete?.removeEventListener("change", rappel);
}
function useLarge(): boolean {
  return useSyncExternalStore(
    abonner,
    () => window.matchMedia?.(LARGE).matches ?? true,
    () => true,
  );
}

/**
 * Les courbes de comptes (lot 11, design system « Graphiques · Courbes de comptes ») : plusieurs comptes de même unité
 * sur la période choisie, un seul axe depuis 0, une couleur de série par courbe, la légende au-dessus, le nom et la
 * dernière valeur au bout de chaque courbe. Immobile. Au survol (toucher, clavier : ← →), un curseur vertical, un point
 * par courbe et l'infobulle du jour ; survoler un nom de la légende met sa courbe en avant. L'axe horizontal est la
 * période : un jour sans relevé coupe la courbe, un historique plus court laisse la gauche vide. Les valeurs de chaque
 * jour sont aussi écrites pour le lecteur d'écran.
 */
export function GraphiqueCourbes({ titre, sousTitre, note, periode, courbes }: Props) {
  const [enAvant, setEnAvant] = useState<string | null>(null);
  const large = useLarge();

  // Les jours connus, placés sur l'axe de la période (les jours connus à droite, le dernier au bord droit).
  const places = courbes.map((c) => pointsDuTrace(c.points, periode));
  const reference = places[0] ?? [];
  const lignes: Ligne[] = reference.map((p, i) => ({
    x: p.x,
    jour: p.jour,
    ...Object.fromEntries(courbes.map((c, k) => [c.cle, places[k][i]?.valeur ?? null])),
  }));
  const { max, pas } = echelleDesComptes(courbes.flatMap((c) => c.points.map((p) => p.valeur)));
  const graduationsY = Array.from({ length: max / pas + 1 }, (_, i) => i * pas);
  const dernierJour = reference.at(-1)?.jour ?? null;
  const n = Math.min(periode, large ? 6 : 3);
  const graduationsX =
    periode <= 1 ? [0] : [...new Set(Array.from({ length: n }, (_, j) => Math.round((j * (periode - 1)) / (n - 1))))];
  const nomDuJour = (x: number) =>
    dernierJour ? jourCourt(decaler(dernierJour, x - (reference.at(-1)?.x ?? periode - 1))) : "";

  const bouts = courbes.flatMap((c, k) => {
    const dernier = [...places[k]].reverse().find((p) => p.valeur !== null);
    return dernier && dernier.valeur !== null ? [{ cle: c.cle, court: c.court, x: dernier.x, valeur: dernier.valeur }] : [];
  });
  const legende: SerieDeLegende[] = courbes.map((c) => ({
    cle: c.cle,
    nom: c.mention ? `${c.nom} · ${c.mention}` : c.nom,
    couleur: c.couleur,
  }));
  const infobulle: SerieDeLegende[] = courbes.map((c) => ({ cle: c.cle, nom: c.nom, couleur: c.couleur }));

  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{titre}</h3>
        <p className="text-sm text-brume">{sousTitre}</p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      <Legende series={legende} enAvant={enAvant} surSurvol={setEnAvant} />
      <ChartContainer
        config={{}}
        className="mt-3 aspect-auto h-59 w-full rounded-lg sm:h-75 [&_.recharts-surface]:outline-none [&_.recharts-surface:focus-visible]:outline-3 [&_.recharts-surface:focus-visible]:outline-offset-2 [&_.recharts-surface:focus-visible]:outline-brume"
      >
        <LineChart
          data={lignes}
          margin={{ top: 12, right: large ? 128 : 76, bottom: 4, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke="var(--nuit-trait)" />
          <XAxis
            dataKey="x"
            type="number"
            domain={[0, Math.max(periode - 1, 1)]}
            ticks={graduationsX}
            tickFormatter={nomDuJour}
            tickLine={false}
            axisLine={false}
            interval={0}
            tick={{ fill: "var(--brume)", fontSize: 12, fontFamily: "var(--font-archivo)" }}
          />
          <YAxis
            width={32}
            domain={[0, max]}
            ticks={graduationsY}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--brume)", fontSize: 12, fontFamily: "var(--font-archivo)" }}
          />
          <ChartTooltip
            cursor={{ stroke: "var(--brume)", strokeWidth: 1 }}
            content={<InfobulleDesComptes series={infobulle} />}
            isAnimationActive={false}
          />
          {courbes.map((c) => (
            <Line
              key={c.cle}
              dataKey={c.cle}
              name={c.nom}
              type="linear"
              stroke={couleur(c.couleur)}
              strokeWidth={2}
              strokeOpacity={enAvant === null || enAvant === c.cle ? 1 : 0.3}
              strokeLinejoin="round"
              strokeLinecap="round"
              connectNulls={false}
              dot={(p) => {
                const dernier = bouts.find((b) => b.cle === c.cle);
                return dernier && p.payload?.x === dernier.x && p.cx !== undefined && p.cy !== undefined ? (
                  <circle key={`bout-${c.cle}`} cx={p.cx} cy={p.cy} r={3} fill={couleur(c.couleur)} />
                ) : (
                  <g key={`point-${c.cle}-${p.index}`} />
                );
              }}
              activeDot={{ r: 4, fill: couleur(c.couleur), stroke: "var(--nuit-carte)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
          <BoutsDesCourbes bouts={bouts} max={max} periode={periode} large={large} enAvant={enAvant} />
        </LineChart>
      </ChartContainer>
      <ul className="sr-only">
        {lignes.map((l) => (
          <li key={l.jour}>
            {`${jourCourt(l.jour)} : ${
              courbes.every((c) => l[c.cle] === null)
                ? "pas de relevé"
                : courbes.map((c) => `${c.nom} ${l[c.cle] === null ? "—" : entier(Number(l[c.cle]))}`).join(", ")
            }`}
          </li>
        ))}
      </ul>
    </figure>
  );
}
