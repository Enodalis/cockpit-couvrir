import { CarteDesLieux } from "@/components/carte/carte-des-lieux";
import { placer, tracerContour } from "@/components/carte/projection";
import { Chiffre, evolutionDe } from "@/components/chiffre";
import { entier, pourcentage } from "@/components/format";
import { GraphiqueBarres } from "@/components/graphique-barres";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { type Incident, type SansValeur, notesDe } from "@/components/note-d-incident";
import {
  COULEURS_DES_SORTES,
  MOTIFS_D_ECART,
  NIVEAUX_DE_CONFORT,
  SORTES_DE_MANQUE,
  couleur,
  couleurDeGrammage,
  nomDeGrammage,
  nomDeMarque,
} from "@/components/libelles";
import type { ReactNode } from "react";
import { SurTitre } from "@/components/sur-titre";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import type { VueEvolution } from "@/services/evolution";
import type { VueMonetisation } from "@/services/monetisation";

/** Les marques présentes dans les stocks : une liste classée (une vingtaine de marques ne tiennent pas en barres). */
function MarquesPresentes({ monetisation, note }: { monetisation: VueMonetisation; note?: ReactNode }) {
  return (
    <div className="rounded-xl bg-nuit-carte p-4">
      <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">Marques présentes dans les stocks</h3>
      <p className="text-sm text-brume">{entier(monetisation.couvertures)} couvertures</p>
      {note ? <p className="text-sm text-brume">{note}</p> : null}
      <Table className="mt-3">
        <TableBody>
          {monetisation.marques.map((m) => (
            <TableRow
              key={m.marque}
              className="border-nuit-trait transition-colors duration-120 hover:bg-nuit-survol motion-reduce:transition-none"
            >
              <TableCell className="py-1.5 pl-2 text-sm text-foin">{nomDeMarque(m.marque)}</TableCell>
              <TableCell className="w-14 py-1.5 text-right font-chiffre font-semibold text-foin tabular-nums">
                {entier(m.couvertures)}
              </TableCell>
              <TableCell className="w-14 py-1.5 pr-2 text-right text-sm text-brume tabular-nums">
                {pourcentage(m.part)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** La carte des lieux, dans sa carte du design system ; les communes aussi en texte pour le lecteur d'écran. */
function OuSontLesUtilisateurs({ lieux, note }: { lieux: VueMonetisation["lieux"]; note?: ReactNode }) {
  const points = lieux.points.map((p) => ({ codeInsee: p.codeInsee, nom: p.nom, lieux: p.lieux, ...placer(p.latitude, p.longitude) }));
  return (
    <figure className="rounded-xl bg-nuit-carte p-4">
      <figcaption>
        <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">Où sont les utilisateurs</h3>
        <p className="text-sm text-brume">
          {`${entier(lieux.total)} lieux dans ${entier(lieux.communes)} communes · un point au centre de chaque commune`}
        </p>
        {note ? <p className="text-sm text-brume">{note}</p> : null}
      </figcaption>
      <CarteDesLieux contour={tracerContour()} points={points} />
      <ul className="sr-only">
        {lieux.points.map((p) => (
          <li key={p.codeInsee}>{`${p.nom} : ${entier(p.lieux)} ${p.lieux > 1 ? "lieux" : "lieu"}`}</li>
        ))}
      </ul>
    </figure>
  );
}

const TITRE = (
  <h2 id="bloc-monetisation" className="mt-8 mb-3 font-heading text-lg font-semibold tracking-tight text-foin">
    Monétisation
  </h2>
);

/**
 * Le bloc quand la base de l'app n'a aucune valeur : ses cartes, sans valeur, avec le mot de son état (« Pas encore
 * relevé », lot 5 ; « Non branché », lot 12).
 */
function MonetisationSansValeur({ sansValeur: { mot, note } }: { sansValeur: SansValeur }) {
  const carte = (libelle: string, mention?: string) => <Chiffre libelle={libelle} mention={mention} absent={mot} note={note} />;
  return (
    <section aria-labelledby="bloc-monetisation">
      {TITRE}
      <GroupeDeChiffres titre="Manques" premier>
        {carte("Chevaux avec un manque")}
        {carte("Avec un manque aujourd’hui")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Stocks">
        {carte("Usées sans remplaçante")}
        {carte("Couvertures ajoutées", "approche du rythme d’achat")}
      </GroupeDeChiffres>
      <GroupeDeChiffres titre="Chevaux">
        {carte("Au pré")}
        {carte("Tondus")}
      </GroupeDeChiffres>
    </section>
  );
}

/**
 * Le bloc Monétisation (lots 2 et 3), d'après docs/designs/lot-2.html et lot-3.html ; l'évolution de chaque chiffre
 * (lot 4, docs/designs/lot-4.html). Les graphiques et la carte restent au dernier relevé. Quand la base de l'app est
 * en échec, chaque carte, graphique, liste et la carte des lieux disent la date de leurs valeurs (lot 5).
 */
export function BlocMonetisation({
  monetisation: m,
  evolution,
  incident,
  sansValeur = null,
}: {
  monetisation: VueMonetisation | null;
  evolution?: VueEvolution | null;
  incident?: Incident | null;
  /** La base de l'app n'a aucune valeur (jamais relevée, non branchée) : le mot de son état et sa note. */
  sansValeur?: SansValeur | null;
}) {
  if (!m) return sansValeur ? <MonetisationSansValeur sansValeur={sansValeur} /> : null;
  const notes = notesDe(incident);
  return (
    <section aria-labelledby="bloc-monetisation">
      {TITRE}

      <GroupeDeChiffres titre="Manques" premier>
        <Chiffre
          libelle="Chevaux avec un manque"
          valeur={entier(m.chevauxAvecManque)}
          complement={`sur 30 jours, sur ${entier(m.chevaux)} chevaux`}
          evolution={evolutionDe(evolution, "chevauxAvecManque")}
          note={notes.carte}
        />
        <Chiffre
          libelle="Avec un manque aujourd’hui"
          valeur={entier(m.chevauxAvecManqueAujourdhui)}
          complement="au dernier relevé"
          evolution={evolutionDe(evolution, "chevauxAvecManqueAujourdhui")}
          note={notes.carte}
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Chevaux par sorte de manque"
          sousTitre="Sur 30 jours · un cheval compte dans chaque sorte qu’il a eue"
          note={notes.graphique}
          donnees={m.manquesParSorte.map((s) => ({
            libelle: SORTES_DE_MANQUE[s.sorte],
            valeur: s.chevaux,
            couleur: couleur(COULEURS_DES_SORTES[s.sorte]),
          }))}
          nomDeLaValeur="Chevaux"
          valeursEcrites
        />
        <GraphiqueBarres
          titre="Manque de grammage, par grammage"
          sousTitre="Sur 30 jours · chevaux concernés"
          note={notes.graphique}
          donnees={m.manqueParGrammage.map((g) => ({
            libelle: nomDeGrammage(g.grammage),
            valeur: g.chevaux,
            couleur: couleur(couleurDeGrammage(g.grammage)),
          }))}
          nomDeLaValeur="Chevaux"
          valeursEcrites
        />
      </div>

      <GroupeDeChiffres titre="Stocks">
        <Chiffre
          libelle="Usées sans remplaçante"
          valeur={entier(m.useesSansRemplacante)}
          complement={`sur ${entier(m.usees)} couvertures usées`}
          evolution={evolutionDe(evolution, "useesSansRemplacante")}
          note={notes.carte}
        />
        <Chiffre
          libelle="Couvertures ajoutées"
          mention="approche du rythme d’achat"
          valeur={entier(m.couverturesAjoutees.valeur)}
          complement="sur 30 jours · comptes de plus de 7 jours"
          evolution={evolutionDe(evolution, "couverturesAjoutees")}
          note={notes.carte}
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Grammages les plus possédés"
          sousTitre={`Toutes marques confondues, liners compris · ${entier(m.couvertures)} couvertures`}
          note={notes.graphique}
          donnees={m.grammagesPossedes.map((g) => ({
            libelle: nomDeGrammage(g.grammage),
            valeur: g.couvertures,
            couleur: couleur(couleurDeGrammage(g.grammage)),
          }))}
          nomDeLaValeur="Couvertures"
          valeursEcrites={false}
        />
        <MarquesPresentes monetisation={m} note={notes.graphique} />
      </div>

      <GroupeDeChiffres titre="Chevaux">
        <Chiffre
          libelle="Au pré"
          valeur={pourcentage(m.auPre.part)}
          complement={`${entier(m.auPre.nombre)} chevaux sur ${entier(m.chevaux)} · ${entier(m.auBox)} au box`}
          evolution={evolutionDe(evolution, "auPre")}
          note={notes.carte}
        />
        <Chiffre
          libelle="Tondus"
          valeur={pourcentage(m.tondus.part)}
          complement={`${entier(m.tondus.nombre)} chevaux sur ${entier(m.chevaux)}`}
          evolution={evolutionDe(evolution, "tondus")}
          note={notes.carte}
        />
      </GroupeDeChiffres>

      <SurTitre className="mt-4 mb-2">Lieux</SurTitre>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <OuSontLesUtilisateurs lieux={m.lieux} note={notes.graphique} />
      </div>

      <SurTitre className="mt-4 mb-2">Confiance dans le conseil</SurTitre>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Écarts au conseil"
          sousTitre={`Sur 30 jours · ${entier(m.ecarts.total)} réponses, par motif`}
          note={notes.graphique}
          donnees={m.ecarts.parMotif.map((e) => ({
            libelle: MOTIFS_D_ECART[e.motif].libelle,
            valeur: e.reponses,
            couleur: MOTIFS_D_ECART[e.motif].couleur,
          }))}
          nomDeLaValeur="Réponses"
          valeursEcrites
        />
        <GraphiqueBarres
          titre="Évaluations de confort"
          sousTitre={`Sur 30 jours · ${entier(m.confort.total)} évaluations, par niveau`}
          note={notes.graphique}
          donnees={m.confort.parNiveau.map((n) => ({
            libelle: NIVEAUX_DE_CONFORT[n.niveau].libelle,
            valeur: n.evaluations,
            couleur: NIVEAUX_DE_CONFORT[n.niveau].couleur,
          }))}
          nomDeLaValeur="Évaluations"
          valeursEcrites
        />
      </div>
    </section>
  );
}
