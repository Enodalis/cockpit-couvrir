"use client";

import { Line, LineChart, XAxis, YAxis } from "recharts";
import { entier, jourCourt, pourcentage, uneDecimale } from "@/components/format";
import { domaineDuTrace, pointsDuTrace } from "@/components/trace";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import type { Evolution } from "@/services/evolution";

type Props = {
  evolution: Evolution;
  periode: number;
  /** Le nom du chiffre dans l'infobulle (« Utilisateurs »). */
  nom: string;
};

/** La valeur d'un jour dans l'infobulle, écrite comme sur la carte. */
function enForme(valeur: number, nature: Evolution["nature"]): string {
  if (nature === "part") return pourcentage(valeur);
  if (nature === "rapport") return uneDecimale(valeur);
  return entier(valeur);
}

/** L'infobulle des graphiques (design system) : le jour, puis le nom du chiffre et sa valeur. */
function Infobulle({
  active,
  payload,
  nom,
  nature,
}: {
  active?: boolean;
  payload?: readonly { payload?: { jour: string; valeur: number | null } }[];
  nom: string;
  nature: Evolution["nature"];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point || point.valeur === null) return null;
  return (
    <div className="min-w-40 rounded-lg border border-nuit-trait bg-nuit-haute px-3 py-2 text-sm">
      <p className="mb-1 font-medium text-foin">{jourCourt(point.jour)}</p>
      <p className="flex items-center justify-between gap-4 text-brume">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-xs bg-brume" />
          {nom}
        </span>
        <span className="font-chiffre font-semibold text-foin tabular-nums">{enForme(point.valeur, nature)}</span>
      </p>
    </div>
  );
}

/** Le disque du dernier relevé, au bout du tracé : c'est la valeur affichée sur la carte. */
function Disque(props: { cx?: number; cy?: number; index?: number; dernier: number }) {
  const { cx, cy, index, dernier } = props;
  if (index !== dernier || cx === undefined || cy === undefined) return <g key={`vide-${index}`} />;
  return <circle key="dernier" cx={cx} cy={cy} r={3} fill="var(--foin)" />;
}

/**
 * Le tracé d'évolution d'une carte de chiffre (design system, « Chiffre · Évolution ») : 136 × 40, sans graduation, trait
 * 2 brume, le dernier relevé en disque foin. L'axe horizontal est la période : les jours connus à droite, un jour sans
 * relevé coupe le trait. Immobile ; masqué au lecteur d'écran, la variation écrite le dit.
 */
export function TraceEvolution({ evolution, periode, nom }: Props) {
  const donnees = pointsDuTrace(evolution.points, periode);
  const dernier = donnees.length - 1;
  return (
    <ChartContainer
      data-trace-evolution
      config={{}}
      className="aspect-auto h-10 w-34 shrink-0 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-brume"
      initialDimension={{ width: 136, height: 40 }}
      aria-hidden="true"
    >
      <LineChart data={donnees} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <XAxis dataKey="x" type="number" domain={[0, Math.max(periode - 1, 1)]} hide />
        <YAxis domain={domaineDuTrace(evolution.points.map((p) => p.valeur))} hide />
        <ChartTooltip
          cursor={{ stroke: "var(--brume)", strokeWidth: 1 }}
          content={<Infobulle nom={nom} nature={evolution.nature} />}
          isAnimationActive={false}
        />
        <Line
          dataKey="valeur"
          type="linear"
          stroke="var(--brume)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          connectNulls={false}
          dot={(p) => <Disque key={`point-${p.index}`} cx={p.cx} cy={p.cy} index={p.index} dernier={dernier} />}
          activeDot={{ r: 4, fill: "var(--foin)", stroke: "var(--nuit-carte)", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
