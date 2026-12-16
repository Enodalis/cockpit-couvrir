"use client";

import { type PointerEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { HAUTEUR, LARGEUR } from "./projection";

/** Un point déjà placé : `x` et `y` en pourcentage de la carte. */
/** Un point de la carte : `codeInsee` le distingue d'une commune homonyme. */
export type PointPlace = { codeInsee: string; nom: string; lieux: number; x: number; y: number };

type Vue = { echelle: number; tx: number; ty: number };

/** Le point survolé, et le côté où l'infobulle a la place de s'ouvrir dans la fenêtre de la carte. */
type Survol = PointPlace & { aGauche: boolean; enHaut: boolean };

const ECHELLE_MAX = 6;
const PAS_DE_ZOOM = 1.6;

const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** La taille d'un point : 10 px pour un lieu, un peu plus à chaque lieu de plus. */
const taille = (lieux: number) => 10 + 5 * Math.sqrt(lieux - 1);
const libelle = (p: PointPlace) => `${p.nom} · ${p.lieux} ${p.lieux > 1 ? "lieux" : "lieu"}`;

/**
 * La carte des lieux (lot 3) : le contour en SVG, les points posés en HTML par-dessus. Zoomer agrandit le contour, pas
 * les points : les points voisins se séparent. Boutons « + » et « − », pincement à deux doigts et glisser au doigt.
 * Aucun chiffre sur un point ; le survol (le toucher) donne la ville et le nombre de lieux.
 */
export function CarteDesLieux({ contour, points }: { contour: string; points: PointPlace[] }) {
  const fenetre = useRef<HTMLDivElement>(null);
  const [vue, setVue] = useState<Vue>({ echelle: 1, tx: 0, ty: 0 });
  const [survol, setSurvol] = useState<Survol | null>(null);
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const ecartPrecedent = useRef(0);

  /** Garde la carte dans sa fenêtre : pas de dézoom sous la carte entière, pas de bord vide en glissant. */
  const borner = (v: Vue): Vue => {
    const echelle = borne(v.echelle, 1, ECHELLE_MAX);
    if (echelle === 1) return { echelle: 1, tx: 0, ty: 0 };
    const largeur = fenetre.current?.clientWidth ?? 0;
    const hauteur = fenetre.current?.clientHeight ?? 0;
    return {
      echelle,
      tx: borne(v.tx, largeur - largeur * echelle, 0),
      ty: borne(v.ty, hauteur - hauteur * echelle, 0),
    };
  };

  /** Zoome d'un facteur autour d'un point de la fenêtre, qui reste sous le doigt. */
  const zoomer = (facteur: number, cx: number, cy: number) =>
    setVue((v) => {
      const echelle = borne(v.echelle * facteur, 1, ECHELLE_MAX);
      return borner({
        echelle,
        tx: cx - ((cx - v.tx) * echelle) / v.echelle,
        ty: cy - ((cy - v.ty) * echelle) / v.echelle,
      });
    });
  const zoomerAuCentre = (facteur: number) =>
    zoomer(facteur, (fenetre.current?.clientWidth ?? 0) / 2, (fenetre.current?.clientHeight ?? 0) / 2);

  const appui = (e: PointerEvent) => pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const deplacement = (e: PointerEvent) => {
    const avant = pointeurs.current.get(e.pointerId);
    if (!avant) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointeurs.current.size === 1) {
      const [dx, dy] = [e.clientX - avant.x, e.clientY - avant.y];
      setVue((v) => (v.echelle > 1 ? borner({ ...v, tx: v.tx + dx, ty: v.ty + dy }) : v));
    } else if (pointeurs.current.size === 2) {
      const [a, b] = [...pointeurs.current.values()];
      const ecart = Math.hypot(a.x - b.x, a.y - b.y);
      const cadre = fenetre.current?.getBoundingClientRect();
      if (ecartPrecedent.current && cadre) {
        zoomer(ecart / ecartPrecedent.current, (a.x + b.x) / 2 - cadre.left, (a.y + b.y) / 2 - cadre.top);
      }
      ecartPrecedent.current = ecart;
    }
  };
  const fin = (e: PointerEvent) => {
    pointeurs.current.delete(e.pointerId);
    ecartPrecedent.current = 0;
  };

  /** Montre l'infobulle d'un point, ouverte vers l'intérieur de la carte pour n'être jamais coupée par son bord. */
  const survoler = (p: PointPlace, e: PointerEvent<HTMLElement>) => {
    const cadre = fenetre.current?.getBoundingClientRect();
    const point = e.currentTarget.getBoundingClientRect();
    const [x, y] = [point.left + point.width / 2 - (cadre?.left ?? 0), point.top + point.height / 2 - (cadre?.top ?? 0)];
    setSurvol({ ...p, aGauche: x > (cadre?.width ?? 0) * 0.55, enHaut: y > (cadre?.height ?? 0) * 0.65 });
  };

  const contreEchelle = `scale(${1 / vue.echelle})`;
  return (
    <div>
      <div
        ref={fenetre}
        className="relative mt-3 aspect-[620/610] overflow-hidden rounded-lg"
        // Carte entière : le doigt fait défiler la page. Carte zoomée : le doigt déplace la carte.
        style={{ touchAction: vue.echelle > 1 ? "none" : "pan-y" }}
        onPointerDown={appui}
        onPointerMove={deplacement}
        onPointerUp={fin}
        onPointerCancel={fin}
        onPointerLeave={fin}
      >
        <div
          data-echelle={String(vue.echelle)}
          className="absolute inset-0 origin-top-left"
          style={{ transform: `translate(${vue.tx}px, ${vue.ty}px) scale(${vue.echelle})` }}
        >
          <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} className="absolute inset-0 size-full" aria-hidden="true">
            <path
              d={contour}
              className="fill-nuit stroke-nuit-trait"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map((p) => (
            <span
              key={p.codeInsee}
              role="img"
              aria-label={libelle(p)}
              className="absolute cursor-pointer rounded-full border-2 border-nuit-carte bg-serie-1"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${taille(p.lieux)}px`,
                height: `${taille(p.lieux)}px`,
                transform: `translate(-50%, -50%) ${contreEchelle}`,
              }}
              onPointerEnter={(e) => survoler(p, e)}
              onPointerDown={(e) => survoler(p, e)}
              onPointerLeave={() => setSurvol(null)}
            />
          ))}
          {survol ? (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 min-w-40 rounded-lg border border-nuit-trait bg-nuit-haute px-3 py-2 text-sm"
              style={{
                ...(survol.aGauche ? { right: `${100 - survol.x}%` } : { left: `${survol.x}%` }),
                ...(survol.enHaut ? { bottom: `${100 - survol.y}%` } : { top: `${survol.y}%` }),
                transformOrigin: `${survol.enHaut ? "bottom" : "top"} ${survol.aGauche ? "right" : "left"}`,
                transform: `translate(${survol.aGauche ? -12 : 12}px, ${survol.enHaut ? -12 : 12}px) ${contreEchelle}`,
              }}
            >
              <div className="mb-1 font-medium text-foin">{survol.nom}</div>
              <div className="flex justify-between gap-4 text-brume">
                <span>Lieux</span>
                <span className="font-chiffre font-semibold text-foin tabular-nums">{survol.lieux}</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        {vue.echelle > 1 ? (
          <Button
            variant="outline"
            className="h-11 bg-nuit-carte px-4 font-heading text-base font-semibold text-foin"
            onClick={() => setVue({ echelle: 1, tx: 0, ty: 0 })}
          >
            Recentrer
          </Button>
        ) : null}
        <Button
          variant="outline"
          aria-label="Dézoomer"
          className="h-11 w-11 bg-nuit-carte font-heading text-xl text-foin"
          onClick={() => zoomerAuCentre(1 / PAS_DE_ZOOM)}
        >
          −
        </Button>
        <Button
          variant="outline"
          aria-label="Zoomer"
          className="h-11 w-11 bg-nuit-carte font-heading text-xl text-foin"
          onClick={() => zoomerAuCentre(PAS_DE_ZOOM)}
        >
          +
        </Button>
      </div>
    </div>
  );
}
