// Présentation : la commande du relevé, seconde porte d'entrée à côté de l'écran. Elle n'appelle que le service.
// Elle répond en JSON ; un échec de source n'est pas un échec de la commande, qui ne sort en erreur que si le relevé
// n'a pas pu tourner (configuration illisible, base injoignable).

type Releveur = { relever(): Promise<unknown> };
type Ecrire = (texte: string) => void;

/** Lance le relevé, écrit sa réponse et rend le code de sortie : 0 s'il a tourné, 1 sinon. */
export async function lancerReleve(service: Releveur, ecrire: Ecrire, ecrireErreur: Ecrire): Promise<number> {
  try {
    ecrire(`${JSON.stringify(await service.relever())}\n`);
    return 0;
  } catch (erreur) {
    ecrireErreur(`${JSON.stringify({ erreur: erreur instanceof Error ? erreur.message : String(erreur) })}\n`);
    return 1;
  }
}
