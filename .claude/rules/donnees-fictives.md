---
paths:
  - "_test/**"
  - "docs/designs/**"
  - "src/data/fictif/**"
  - ".env.example"
---

# Données fictives

Le dépôt doit pouvoir être publié tel quel, historique compris : tout fichier versionné sera lu par n'importe qui.
Le jeu fictif a sa place dans le dépôt ; une donnée réelle, jamais.

## Règles

- **Le jeu fictif est généré, jamais dérivé du vrai** : un générateur à graine fixe, donc reproductible, de même forme
  que les vraies sources. Jamais copié, recalé ni « inspiré » d'un vrai relevé (pas de vrais chiffres multipliés par
  un facteur).
- **Le jeu fictif est une source comme les autres** : il implémente les mêmes interfaces que les vraies sources ; la
  démonstration ne s'en distingue que par `container.ts`.
- **Une fixture de lecteur est écrite à la main**, à la forme de la vraie réponse, jamais collée depuis une vraie
  réponse de Supabase, d'App Store Connect ou de la Play Console.
- **Comptes fictifs** : adresses en `@example.com`, identifiants générés. Jamais une vraie adresse, même la mienne.
- **Communes fictives** : tirées d'un référentiel public, sans lien avec les vraies écuries.
- **Aucun identifiant de production** : ni référence du projet Supabase, ni clé, ni ID d'émetteur App Store Connect,
  ni compte de service Google, ni jeton Turso, pas même dans un commentaire ou un exemple.
- **Maquettes et captures** : jeu fictif seulement.

## Comment vérifier

Doivent ne rien renvoyer, sur l'arbre puis sur l'historique (`git log -p --all | rg …`) :
1. `rg -n "[a-z]{20}\.supabase\.co|sb_secret_|service_role" .`
2. `rg -n "BEGIN (RSA |EC )?PRIVATE KEY|\"private_key\"|eyJ[A-Za-z0-9_-]{20,}\." .`
3. `rg -n -i "@(gmail|hotmail|outlook|live|yahoo|icloud|orange|free|wanadoo|sfr|laposte)\." .`
