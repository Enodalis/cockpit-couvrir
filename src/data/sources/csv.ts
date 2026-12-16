// Couche données : la lecture des CSV de la Play Console (lot 8). Google les sert en UTF-16 ; on reconnaît l'encodage à
// la marque de début du fichier, ou, sans marque, à l'octet nul d'un texte UTF-16 petit-boutiste. Les cellules suivent la
// règle des CSV : séparées par des virgules, entre guillemets quand elles en contiennent, guillemets doublés.

/** Le texte d'un fichier, quel que soit son encodage (UTF-16 petit- ou gros-boutiste, UTF-8). */
export function decoderTexte(octets: Uint8Array): string {
  const [a, b, c] = octets;
  if (a === 0xff && b === 0xfe) return new TextDecoder("utf-16le").decode(octets.subarray(2));
  if (a === 0xfe && b === 0xff) return new TextDecoder("utf-16be").decode(octets.subarray(2));
  if (a === 0xef && b === 0xbb && c === 0xbf) return new TextDecoder("utf-8").decode(octets.subarray(3));
  if (octets.length >= 2 && b === 0 && a !== 0) return new TextDecoder("utf-16le").decode(octets);
  return new TextDecoder("utf-8").decode(octets);
}

/** Les rangées d'un CSV, cellule par cellule ; la ligne vide de la fin ne compte pas. */
export function lireCsv(texte: string): string[][] {
  const rangees: string[][] = [];
  let rangee: string[] = [];
  let cellule = "";
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const car = texte[i];
    if (entreGuillemets) {
      if (car === '"' && texte[i + 1] === '"') {
        cellule += '"';
        i++;
      } else if (car === '"') entreGuillemets = false;
      else cellule += car;
    } else if (car === '"') entreGuillemets = true;
    else if (car === ",") {
      rangee.push(cellule);
      cellule = "";
    } else if (car === "\n" || car === "\r") {
      if (car === "\r" && texte[i + 1] === "\n") i++;
      rangee.push(cellule);
      rangees.push(rangee);
      rangee = [];
      cellule = "";
    } else cellule += car;
  }
  if (cellule !== "" || rangee.length > 0) {
    rangee.push(cellule);
    rangees.push(rangee);
  }
  return rangees;
}
