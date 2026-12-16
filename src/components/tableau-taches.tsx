import type { ReactNode } from "react";
import { dateAHeure, entier } from "@/components/format";
import { nomDeTache, nomDuRythme } from "@/components/libelles";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TacheVue } from "@/services/sante";

const TITRE = "Les tâches du serveur";

/** « En échec · notifications-purge » : l'état est un mot en tête de la seconde ligne, sans couleur. */
function SecondeLigne({ tache }: { tache: TacheVue }) {
  return (
    <>
      {tache.enEchec ? <span className="text-foin">En échec</span> : null}
      {tache.enEchec ? " · " : null}
      {tache.nom}
    </>
  );
}

/** « A, B et C » */
const enumerer = (mots: string[]) =>
  mots.length < 2 ? mots.join("") : `${mots.slice(0, -1).join(", ")} et ${mots[mots.length - 1]}`;

/**
 * Les tâches planifiées de la base de l'app (design system, « Tableaux ») : un tableau sur PC, replié en lignes sur le
 * téléphone. Une tâche dont le dernier passage a échoué le dit par le mot « En échec ».
 */
export function TableauTaches({ taches, note }: { taches: TacheVue[]; note?: ReactNode }) {
  const appelantes = taches.filter((t) => t.appelleUneFonction).map((t) => nomDeTache(t.nom));
  return (
    <div className="rounded-xl bg-nuit-carte p-4">
      <h3 className="font-heading text-lg font-semibold tracking-tight text-foin">{TITRE}</h3>
      <p className="text-sm text-brume">Sur 30 jours · les travaux planifiés de la base de l’app</p>
      {note ? <p className="text-sm text-brume">{note}</p> : null}

      <div className="mt-3 hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow className="border-nuit-trait hover:bg-transparent">
              <TableHead className="pl-2 text-sm font-medium text-brume">Tâche</TableHead>
              <TableHead className="text-sm font-medium text-brume">Rythme</TableHead>
              <TableHead className="text-sm font-medium text-brume">Dernier passage</TableHead>
              <TableHead className="text-sm font-medium text-brume">Dernier échec</TableHead>
              <TableHead className="pr-2 text-right text-sm font-medium text-brume">Échecs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {taches.map((t) => (
              <TableRow
                key={t.nom}
                className="border-nuit-trait align-top transition-colors duration-120 hover:bg-nuit-survol motion-reduce:transition-none"
              >
                <TableCell className="py-2 pl-2 text-sm whitespace-normal text-brume">
                  <div className="text-foin">{nomDeTache(t.nom)}</div>
                  <div>
                    <SecondeLigne tache={t} />
                  </div>
                </TableCell>
                <TableCell className="py-2 text-sm text-brume">{nomDuRythme(t.rythme)}</TableCell>
                <TableCell className="py-2 text-sm text-brume">
                  {t.dernierPassage ? dateAHeure(t.dernierPassage) : "jamais"}
                </TableCell>
                <TableCell className="py-2 text-sm text-brume">
                  {t.dernierEchec ? dateAHeure(t.dernierEchec) : "aucun"}
                </TableCell>
                <TableCell className="py-2 pr-2 text-right font-chiffre font-semibold text-foin tabular-nums">
                  {entier(t.echecs)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul aria-label={TITRE} className="mt-3 text-sm text-brume sm:hidden">
        {taches.map((t) => (
          <li key={t.nom} className="border-t border-nuit-trait py-2 first:border-t-0">
            <div className="text-foin">{nomDeTache(t.nom)}</div>
            <div>
              <SecondeLigne tache={t} />
            </div>
            <div>
              {t.dernierPassage ? `Passée le ${dateAHeure(t.dernierPassage)}` : "Jamais passée"} · {nomDuRythme(t.rythme)}
            </div>
            <div>
              {t.echecs > 0 && t.dernierEchec
                ? `${entier(t.echecs)} échec${t.echecs > 1 ? "s" : ""} sur 30 jours, le dernier le ${dateAHeure(t.dernierEchec)}`
                : "Aucun échec sur 30 jours"}
            </div>
          </li>
        ))}
      </ul>

      {appelantes.length > 0 ? (
        <p className="mt-3 text-sm text-brume">
          {`${enumerer(appelantes)} ${appelantes.length > 1 ? "appellent" : "appelle"} une fonction du serveur : un passage réussi dit que l’appel est parti, pas que la fonction a abouti. La réception de la météo se juge dans le groupe Météo.`}
        </p>
      ) : null}
    </div>
  );
}
