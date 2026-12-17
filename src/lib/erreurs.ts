// Une erreur dont le message est une phrase fixe, écrite par le cockpit : la commande du relevé, l'écran et la base du
// cockpit peuvent la répéter telle quelle. Tout autre message (celui d'un pilote, du réseau, d'un fichier) peut nommer un
// chemin, une adresse ou un jeton : il ne sort pas (revue de sécurité). Partagée par la couche données, qui lève ces
// phrases, et par les services, qui ne gardent qu'elles.

export class ErreurAffichable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErreurAffichable";
  }
}
