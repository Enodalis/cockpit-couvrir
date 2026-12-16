import { Chiffre } from "@/components/chiffre";
import { entier, pourcentage } from "@/components/format";
import { GraphiqueBarres } from "@/components/graphique-barres";
import { GroupeDeChiffres } from "@/components/groupe-de-chiffres";
import { SORTES_DE_MANQUE, nomDeGrammage, nomDeMarque } from "@/components/libelles";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import type { VueMonetisation } from "@/services/monetisation";

/** Les marques présentes dans les stocks : une liste classée (une vingtaine de marques ne tiennent pas en barres). */
function MarquesPresentes({ monetisation }: { monetisation: VueMonetisation }) {
  return (
    <div className="rounded-xl bg-nuit-carte p-4">
      <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">Marques présentes dans les stocks</h3>
      <p className="text-sm text-brume">{entier(monetisation.couvertures)} couvertures</p>
      <Table className="mt-3">
        <TableBody>
          {monetisation.marques.map((m) => (
            <TableRow key={m.marque} className="border-nuit-trait hover:bg-transparent">
              <TableCell className="py-1.5 pl-0 text-sm text-foin">{nomDeMarque(m.marque)}</TableCell>
              <TableCell className="w-14 py-1.5 text-right font-chiffre font-semibold text-foin tabular-nums">
                {entier(m.couvertures)}
              </TableCell>
              <TableCell className="w-14 py-1.5 pr-0 text-right text-sm text-brume tabular-nums">
                {pourcentage(m.part)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Le bloc Monétisation (lot 2), d'après docs/designs/lot-2.html. */
export function BlocMonetisation({ monetisation: m }: { monetisation: VueMonetisation }) {
  return (
    <section aria-labelledby="bloc-monetisation">
      <h2 id="bloc-monetisation" className="mt-8 mb-3 font-heading text-lg font-semibold tracking-tight text-foin">
        Monétisation
      </h2>

      <GroupeDeChiffres titre="Manques" premier>
        <Chiffre
          libelle="Chevaux avec un manque"
          valeur={entier(m.chevauxAvecManque)}
          complement={`sur 30 jours, sur ${entier(m.chevaux)} chevaux`}
        />
        <Chiffre
          libelle="Avec un manque aujourd’hui"
          valeur={entier(m.chevauxAvecManqueAujourdhui)}
          complement="au dernier relevé"
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Chevaux par sorte de manque"
          sousTitre="Sur 30 jours · un cheval compte dans chaque sorte qu’il a eue"
          donnees={m.manquesParSorte.map((s) => ({ libelle: SORTES_DE_MANQUE[s.sorte], valeur: s.chevaux }))}
          nomDeLaValeur="Chevaux"
          valeursEcrites
        />
        <GraphiqueBarres
          titre="Manque de grammage, par grammage"
          sousTitre="Sur 30 jours · chevaux concernés"
          donnees={m.manqueParGrammage.map((g) => ({ libelle: nomDeGrammage(g.grammage), valeur: g.chevaux }))}
          nomDeLaValeur="Chevaux"
          valeursEcrites
        />
      </div>

      <GroupeDeChiffres titre="Stocks">
        <Chiffre
          libelle="Usées sans remplaçante"
          valeur={entier(m.useesSansRemplacante)}
          complement={`sur ${entier(m.usees)} couvertures usées`}
        />
        <Chiffre
          libelle="Couvertures ajoutées"
          mention="approche du rythme d’achat"
          valeur={entier(m.couverturesAjoutees.valeur)}
          complement="sur 30 jours, par des comptes de plus de 7 jours"
        />
      </GroupeDeChiffres>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <GraphiqueBarres
          titre="Grammages les plus possédés"
          sousTitre={`Toutes marques confondues, liners compris · ${entier(m.couvertures)} couvertures`}
          donnees={m.grammagesPossedes.map((g) => ({ libelle: nomDeGrammage(g.grammage), valeur: g.couvertures }))}
          nomDeLaValeur="Couvertures"
          valeursEcrites={false}
        />
        <MarquesPresentes monetisation={m} />
      </div>

      <GroupeDeChiffres titre="Chevaux">
        <Chiffre
          libelle="Au pré"
          valeur={pourcentage(m.auPre.part)}
          complement={`${entier(m.auPre.nombre)} chevaux sur ${entier(m.chevaux)} · ${entier(m.auBox)} au box`}
        />
        <Chiffre
          libelle="Tondus"
          valeur={pourcentage(m.tondus.part)}
          complement={`${entier(m.tondus.nombre)} chevaux sur ${entier(m.chevaux)}`}
        />
      </GroupeDeChiffres>
    </section>
  );
}
