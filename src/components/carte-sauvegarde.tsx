import { Chiffre } from "@/components/chiffre";
import { dateEtHeure } from "@/components/format";
import { NoteDIncident, incidentDe } from "@/components/note-d-incident";
import type { EtatDeSourceVu } from "@/services/etat-des-sources";
import type { VueSauvegarde } from "@/services/sauvegarde";

const LIBELLE = "Dernière sauvegarde sur le NAS";

/** « le 16 déc. », « le 16 mai. » : la phrase finit par un point, que l'abréviation du mois porte déjà ou non. */
const finDePhrase = (date: string) => (date.endsWith(".") ? date : `${date}.`);

/**
 * La carte « Dernière sauvegarde sur le NAS » du groupe « Base et sauvegarde » (lot 5, branchée au lot 9). Sur le VPS,
 * la date et l'heure du dernier fichier écrit sur le NAS ; en démonstration, ou sans reçu configuré, « Non branché ».
 * Un tirage qui n'a rien écrit se dit par des mots dans le complément ; une copie du reçu illisible, par la note
 * d'incident du design system, comme toute source en échec.
 */
export function CarteSauvegarde({ etat, vue }: { etat: EtatDeSourceVu | null; vue: VueSauvegarde | null }) {
  if (etat?.etat === "pas_encore_relevee") {
    return (
      <Chiffre
        libelle={LIBELLE}
        absent="Pas encore relevé"
        note={`Le reçu de la sauvegarde n’a jamais été lu · en échec depuis le ${finDePhrase(dateEtHeure(etat.depuis).date)}`}
      />
    );
  }
  if (!etat || etat.etat === "non_branchee" || !vue) {
    return <Chiffre libelle={LIBELLE} absent="Non branché" note="Le reçu de la sauvegarde ne se lit que sur le VPS." />;
  }

  const incident = incidentDe(etat);
  const note = incident ? <NoteDIncident {...incident} /> : undefined;
  if (!vue.derniere) {
    return (
      <Chiffre libelle={LIBELLE} valeur="Aucune" complement={`depuis le ${dateEtHeure(vue.premierRecu).date}`} note={note} />
    );
  }
  const { date, heure } = dateEtHeure(vue.derniere);
  const complement = vue.tirageVide
    ? `à ${heure} · le tirage du ${dateEtHeure(vue.dernierRecu).date} n’a rien écrit`
    : `à ${heure}`;
  return <Chiffre libelle={LIBELLE} valeur={date} complement={complement} note={note} />;
}
