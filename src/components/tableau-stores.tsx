import type { ReactNode } from "react";
import { dateEtHeure, entier, jourCourt, pourcentageUneDecimale } from "@/components/format";
import { PUBLIE_PAR, SOURCES, STORES, STORES_NON_BRANCHES, STORES_SANS_RAPPORT } from "@/components/libelles";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import { type ChiffresDeStore, type NomDeStore, STORES as ORDRE_DES_STORES, type VueStores } from "@/services/stores";

/** L'état de chaque store, tel que l'écran le lit (lot 7). */
export type EtatsDesStores = Partial<Record<NomDeStore, EtatDeSourceVu | null>>;

const TITRE = "Par store";

/** « 15 déc. », sans le point final : une phrase le met. */
const sansPoint = (date: string) => date.replace(/\.$/, "");

/**
 * L'état d'un store, s'il en a un à dire : le mot en foin, puis la suite en brume (design system, « Tableaux »). Rien
 * pour un store à jour qui a des valeurs.
 */
export function etatDuStore(store: NomDeStore, etat: EtatDeSourceVu | null | undefined, avecValeurs: boolean): ReactNode {
  const ligne = (mot: string, suite: ReactNode, separateur = " · ") => (
    <>
      <span className="text-foin">{mot}</span>
      {separateur}
      {suite}
    </>
  );
  if (!etat || etat.etat === "non_branchee") return ligne("Non branché", STORES_NON_BRANCHES[store]);
  if (etat.etat === "pas_encore_relevee") {
    const nom = SOURCES[store].replace(/^L’/, "l’");
    return ligne("Pas encore relevé", `${nom} n’a jamais répondu, en échec depuis le ${sansPoint(dateEtHeure(etat.depuis).date)}.`);
  }
  if (!avecValeurs) return ligne("Aucun rapport", STORES_SANS_RAPPORT[store]);
  if (etat.etat === "en_echec") {
    const { date, heure } = dateEtHeure(etat.valeurDu);
    return ligne(
      "En échec",
      <>
        depuis le {dateEtHeure(etat.depuis).date} · valeurs du relevé du {date} à <span className="text-foin">{heure}</span>
      </>,
      " ",
    );
  }
  return null;
}

type Rangee = { cle: string; nom: string; chiffres: ChiffresDeStore | null; etat: ReactNode; ensemble?: boolean };

const conversion = (c: ChiffresDeStore) => (c.conversion === null ? "–" : pourcentageUneDecimale(c.conversion));

/**
 * Le tableau par store (lot 7, docs/designs/lot-7.html) : une rangée par store, les mêmes colonnes ; un store sans
 * valeur garde sa rangée et y écrit son état, jamais 0 ; une rangée « Ensemble » dès que deux stores ont des valeurs.
 * Replié en lignes sur le téléphone.
 */
export function TableauStores({ vue, etats }: { vue: VueStores; etats: EtatsDesStores }) {
  const rangees: Rangee[] = ORDRE_DES_STORES.map((store) => ({
    cle: store,
    nom: STORES[store],
    chiffres: vue.stores[store],
    etat: etatDuStore(store, etats[store], vue.stores[store] !== null),
  }));
  // L'ensemble additionne deux définitions voisines de la vue de la fiche : approché (lot 8).
  if (vue.ensemble) {
    rangees.push({ cle: "ensemble", nom: vue.ensemble.approche ? "Ensemble · approché" : "Ensemble", chiffres: vue.ensemble, etat: null, ensemble: true });
  }
  // Les jours communs (lot 8) : le dernier jour publié par tous les stores qui ont des valeurs, que le sous-titre nomme.
  const avecValeurs = ORDRE_DES_STORES.filter((s) => vue.stores[s] !== null);
  const parQui = avecValeurs.length > 1 ? "les deux stores" : avecValeurs.length === 1 ? PUBLIE_PAR[avecValeurs[0]] : "les stores";
  const sousTitre =
    vue.du && vue.au ? `Sur ${vue.periode} jours, du ${jourCourt(vue.du)} au ${jourCourt(vue.au)} · le dernier jour publié par ${parQui}` : `Sur ${vue.periode} jours`;
  const rangee = "border-nuit-trait transition-colors duration-120 hover:bg-nuit-survol motion-reduce:transition-none";

  return (
    <div className="rounded-xl bg-nuit-carte p-4">
      <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{TITRE}</h3>
      <p className="text-sm text-brume">{sousTitre}</p>

      <div className="mt-3 hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow className="border-nuit-trait hover:bg-transparent">
              <TableHead className="pl-2 text-sm font-medium text-brume">Store</TableHead>
              <TableHead className="text-right text-sm font-medium whitespace-normal text-brume">Vues de la fiche</TableHead>
              <TableHead className="text-right text-sm font-medium text-brume">Installations</TableHead>
              <TableHead className="pr-2 text-right text-sm font-medium text-brume">Conversion</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rangees.flatMap((r) =>
              r.chiffres
                ? [
                    <TableRow key={r.cle} className={`${rangee} ${r.ensemble ? "border-t-brume" : ""}`}>
                      <TableCell className="py-2 pl-2 text-sm text-foin">{r.nom}</TableCell>
                      <TableCell className="py-2 text-right font-chiffre font-semibold text-foin tabular-nums">{entier(r.chiffres.vuesFiche)}</TableCell>
                      <TableCell className="py-2 text-right font-chiffre font-semibold text-foin tabular-nums">{entier(r.chiffres.telechargements)}</TableCell>
                      <TableCell className="py-2 pr-2 text-right font-chiffre font-semibold text-foin tabular-nums">{conversion(r.chiffres)}</TableCell>
                    </TableRow>,
                    ...(r.etat
                      ? [
                          <TableRow key={`${r.cle}-etat`} className="border-nuit-trait hover:bg-transparent">
                            <TableCell colSpan={4} className="pt-0 pb-2 pl-2 text-sm whitespace-normal text-brume">
                              {r.etat}
                            </TableCell>
                          </TableRow>,
                        ]
                      : []),
                  ]
                : [
                    <TableRow key={r.cle} className={rangee}>
                      <TableCell colSpan={4} className="py-2 pl-2 text-sm whitespace-normal text-brume">
                        <div className="text-foin">{r.nom}</div>
                        <div>{r.etat}</div>
                      </TableCell>
                    </TableRow>,
                  ],
            )}
          </TableBody>
        </Table>
      </div>

      <ul aria-label={TITRE} className="mt-3 text-sm text-brume sm:hidden">
        {rangees.map((r) => (
          <li key={r.cle} className={`border-t py-2 first:border-t-0 ${r.ensemble ? "border-brume" : "border-nuit-trait"}`}>
            <div className="text-foin">{r.nom}</div>
            {r.chiffres ? (
              <>
                <div>
                  <span className="text-foin">{entier(r.chiffres.vuesFiche)}</span> vues de la fiche ·{" "}
                  <span className="text-foin">{entier(r.chiffres.telechargements)}</span> installations
                </div>
                <div>
                  Conversion <span className="text-foin">{conversion(r.chiffres)}</span>
                </div>
              </>
            ) : null}
            {r.etat ? <div>{r.etat}</div> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
