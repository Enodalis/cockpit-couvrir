// Présentation : la projection de la carte de France. Le contour et les points partagent le même repère : la
// longitude est resserrée par le cosinus de la latitude moyenne de la métropole (46,5°), le nord est en haut.

import france from "./france-metropole.json";

/** Le repère du dessin : 620 × 610, la métropole et la Corse comprises. */
export const LARGEUR = 620;
export const HAUTEUR = 610;

const ECHELLE = 58;
const RESSERREMENT = Math.cos((46.5 * Math.PI) / 180);
const OUEST = -5.5;
const NORD = 51.5;

function projeter(latitude: number, longitude: number): [number, number] {
  return [(longitude - OUEST) * RESSERREMENT * ECHELLE, (NORD - latitude) * ECHELLE];
}

/** La place d'un point sur la carte, en pourcentage de sa largeur (x) et de sa hauteur (y). */
export function placer(latitude: number, longitude: number): { x: number; y: number } {
  const [x, y] = projeter(latitude, longitude);
  return { x: (x / LARGEUR) * 100, y: (y / HAUTEUR) * 100 };
}

/** Le tracé SVG du contour de la France métropolitaine, dans le repère LARGEUR × HAUTEUR. */
export function tracerContour(): string {
  const polygones = france.geometry.coordinates as number[][][][];
  return polygones
    .flatMap((polygone) =>
      polygone.map(
        (anneau) =>
          `M${anneau
            .map(([longitude, latitude]) => projeter(latitude, longitude).map((v) => v.toFixed(1)).join(","))
            .join("L")}Z`,
      ),
    )
    .join("");
}
