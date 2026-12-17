# Le cockpit sur le VPS (lot 9)

La version personnelle du cockpit tourne sur le VPS : l'écran n'écoute que sur l'adresse tailnet du VPS, le relevé
tourne chaque jour à 06:00 (heure de Paris), et la date de la dernière sauvegarde de la base de l'app sur le NAS se lit
dans le reçu que la chaîne de sauvegarde laisse sur le VPS. Ce dossier ne contient **aucune valeur réelle** (ni
adresse, ni nom de machine, ni compte) : chacune se remplit sur le VPS, dans `/etc/cockpit-couvrir/deploiement.conf`.
`_test/deploiement/` le vérifie.

Dans les commandes ci-dessous, les valeurs entre chevrons sont à remplacer :

| Valeur | Ce que c'est |
|---|---|
| `<vps>` | le nom ou l'adresse par lesquels on ouvre une session SSH sur le VPS |
| `<adresse-tailnet>` | l'adresse tailnet du VPS (`tailscale ip -4` sur le VPS, en `100.x.y.z`) |
| `<port>` | le port de l'écran (`PORT` de la configuration) |
| `<code>`, `<donnees>`, `<compte>` | `CODE`, `DONNEES` et `UTILISATEUR` de la configuration |
| `<node-dossier>` | `NODE_DOSSIER` de la configuration : le Node 24 du cockpit, à lui seul |
| `<ipv4-publique>`, `<ipv6-publique>` | les adresses publiques du VPS (celles de l'hébergeur) |
| `<s21>`, `<pc>`, `tag:vps` | les noms des appareils dans la politique d'accès du tailnet |

## Ce qui est installé

```
VPS
├── /etc/cockpit-couvrir/deploiement.conf      la configuration (root, 644, aucun secret)
├── /usr/local/lib/cockpit-couvrir/            les scripts et les modèles d'unités (root, 755) : root n'exécute
│                                              jamais un fichier que le compte du cockpit peut modifier
├── /etc/systemd/system/cockpit-couvrir*       les unités, écrites à partir des modèles
├── <code>                                     le clone du dépôt, ses dépendances, sa build, et .env.local (600)
├── <donnees>                                  cockpit.db, cockpit-copie.db, recu-sauvegarde.txt
└── /var/lib/cockpit-couvrir                   le dossier du compte du cockpit (cache de pnpm)
```

| Unité | Rôle |
|---|---|
| `cockpit-couvrir.service` | l'écran (`next start`), sur `<adresse-tailnet>:<port>` seulement ; démarre au boot, après Tailscale, et redémarre s'il s'arrête. Le lanceur (`lancer-ecran.sh`) lit l'adresse tailnet à chaque démarrage, l'attend 60 s au plus, et refuse toute adresse hors de `100.64.0.0/10` |
| `cockpit-couvrir-releve.timer` | le relevé chaque jour à 06:00, heure de Paris ; `Persistent=true` rattrape un relevé manqué, VPS éteint |
| `cockpit-couvrir-releve.service` | le relevé (`pnpm --silent releve`), puis une copie cohérente de la base (`pnpm --silent base:copier`, `VACUUM INTO`) que l'archive du VPS emporte |
| `cockpit-couvrir-recu.path` et `.service` | à chaque nouveau reçu de la sauvegarde, sa copie dans `<donnees>/recu-sauvegarde.txt` (640, groupe du cockpit), lue sous l'utilisateur de la sauvegarde. La chaîne de sauvegarde n'est pas modifiée |

Les deux services du cockpit tournent sous un compte système sans shell ni mot de passe, en version personnelle
(`COCKPIT_MODE=personnel`), à l'heure de Paris (`TZ=Europe/Paris` ; le code calcule de toute façon le jour de Paris).
`pnpm releve:historique` y est refusé : il mêlerait du fictif aux vrais relevés.

## Avant l'installation

Sur le PC, dans Git Bash, puis sur le VPS par SSH :

```bash
ssh <vps>
tailscale status                 # le VPS est dans le tailnet, et le téléphone y apparaît
tailscale ip -4                  # <adresse-tailnet>
git --version
ss -tlnp                         # choisir un <port> libre, au-dessus de 1023
```

- **Tailscale** : si le VPS ou le téléphone n'est pas dans le tailnet, installer Tailscale (gratuit) et s'y connecter
  avec le compte du tailnet (sur le VPS : `curl -fsSL https://tailscale.com/install.sh -o /tmp/tailscale.sh`, le lire,
  `sudo sh /tmp/tailscale.sh`, puis `sudo tailscale up`).
- **Node 24 et pnpm** : le cockpit a **son propre Node**, dans `NODE_DOSSIER` (par exemple
  `/opt/cockpit-couvrir/node`), et ne touche jamais au Node du système, que d'autres applications du VPS peuvent
  employer dans une autre version. L'archive officielle de nodejs.org, vérifiée par sa somme SHA-256, puis pnpm dans
  ce même dossier :

  ```bash
  V=v24.x.y                         # la dernière Node 24 : https://nodejs.org/dist/latest-v24.x/
  cd /tmp && curl -fsSLO "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz" \
    && curl -fsSL "https://nodejs.org/dist/$V/SHASUMS256.txt" | grep " node-$V-linux-x64.tar.xz\$" | sha256sum -c -
  sudo install -d -m 755 <node-dossier>
  sudo tar -xJf "node-$V-linux-x64.tar.xz" -C <node-dossier> --strip-components=1 --no-same-owner
  sudo <node-dossier>/bin/npm install -g --prefix <node-dossier> pnpm@12.28.0
  <node-dossier>/bin/node --version  # v24.x
  <node-dossier>/bin/pnpm --version  # 12.28.0, la version de packageManager dans package.json
  ```

### La règle d'accès du tailnet

Le cockpit n'écoute que sur le tailnet ; la politique d'accès du tailnet dit encore quels appareils l'atteignent. Dans la
console d'administration de Tailscale (*Access controls*), ajouter le port de l'écran pour le téléphone (et pour le PC,
s'il n'atteint pas déjà tous les ports du VPS), avec ses tests : la console refuse une politique dont un test échoue.
Remplacer `tag:vps`, `<s21>`, `<pc>`, `<autre-appareil>` et `<port>` par les noms de la politique en place (un hôte
nommé dans `hosts` s'écrit sans `tag:`).

```jsonc
// Dans "acls" :
{"action": "accept", "src": ["<s21>", "<pc>"], "dst": ["tag:vps:<port>"]},

// Dans "tests" :
{"src": "<s21>", "accept": ["tag:vps:<port>"]},
{"src": "<pc>", "accept": ["tag:vps:<port>"]},
{"src": "<autre-appareil>", "deny": ["tag:vps:<port>"]}
```

## Les gestes, dans l'ordre

1. **La configuration** (sur le VPS) :

   ```bash
   sudo install -d -m 755 /etc/cockpit-couvrir
   curl -fsSL https://raw.githubusercontent.com/<proprietaire>/cockpit-couvrir/main/deploiement/deploiement.conf.exemple \
     | sudo tee /etc/cockpit-couvrir/deploiement.conf >/dev/null
   sudo chmod 644 /etc/cockpit-couvrir/deploiement.conf
   sudo nano /etc/cockpit-couvrir/deploiement.conf      # remplir chaque valeur
   ```

2. **L'installation**, depuis un clone de lecture (le dépôt est public) ; le script crée le compte, clone le code dans
   `<code>`, construit l'écran et active les unités :

   ```bash
   git clone --depth 1 https://github.com/<proprietaire>/cockpit-couvrir.git /tmp/cockpit-installation
   less /tmp/cockpit-installation/deploiement/installer.sh
   sudo bash /tmp/cockpit-installation/deploiement/installer.sh
   rm -rf /tmp/cockpit-installation
   ```

3. **Le secret**, tapé par la propriétaire seule : l'adresse de la base de l'app par le rôle en lecture seule du cockpit
   (lot 6), copiée depuis le gestionnaire de mots de passe. Le fichier n'est lisible que par le compte du cockpit :

   ```bash
   sudo install -m 600 -o <compte> -g <compte> /dev/null <code>/.env.local
   sudo nano <code>/.env.local                          # une ligne : COCKPIT_APP_DB_URL=…
   sudo systemctl restart cockpit-couvrir.service
   ```

4. **Le premier relevé**, sans attendre 06:00 :

   ```bash
   sudo systemctl start cockpit-couvrir-releve.service
   journalctl -u cockpit-couvrir-releve.service -n 20 --no-pager
   ```

   La sortie JSON du relevé dit chaque source : `app` et `sauvegarde` « relevée ». Une source « en échec » porte son
   message (par exemple `Le reçu de la sauvegarde est absent.` tant que le reçu n'a pas été copié).

5. **Vérifier**, puis ouvrir `http://<adresse-tailnet>:<port>` depuis le PC et le téléphone :

   ```bash
   systemctl is-active cockpit-couvrir.service cockpit-couvrir-releve.timer cockpit-couvrir-recu.path
   systemctl list-timers cockpit-couvrir-releve.timer
   sudo ss -tlnp | grep ":<port>"                       # une seule ligne : <adresse-tailnet>:<port>
   ls -l <donnees>
   ```

   Si le VPS garde une liste de référence de ses ports en écoute, y enregistrer le nouveau port.

## Mettre à jour

Quand une nouvelle version est dans `main` :

```bash
sudo /usr/local/lib/cockpit-couvrir/mettre-a-jour.sh
```

Le script prend `main` (avance rapide seulement), installe les dépendances (`pnpm install --frozen-lockfile`), arrête
l'écran le temps de la build, le relance et vérifie qu'il répond. Si la build échoue, il reconstruit la version d'avant.
Les migrations de la base s'appliquent seules. Si `deploiement/` a changé, il le dit : lire le diff, puis relancer
`sudo bash /usr/local/lib/cockpit-couvrir/installer.sh`.

## Les preuves des critères du lot 9

1. **Il s'affiche depuis le PC et le téléphone ; il est injoignable depuis une adresse publique.**

   ```bash
   # Sur le PC (Tailscale connecté) : 200
   curl -s -o /dev/null -w '%{http_code}\n' http://<adresse-tailnet>:<port>/
   # Sur le VPS : l'écran n'écoute que sur l'adresse tailnet
   sudo ss -tlnp | grep ":<port>"
   # Hors du tailnet (le PC avec Tailscale déconnecté, ou le téléphone en données mobiles, Tailscale coupé) :
   # aucune réponse, sur l'IPv4 comme sur l'IPv6
   curl -m 5 -s -o /dev/null -w '%{http_code}\n' http://<ipv4-publique>:<port>/      # 000
   curl -6 -m 5 -s -o /dev/null -w '%{http_code}\n' "http://[<ipv6-publique>]:<port>/"   # 000
   ```

   Sur le téléphone : `http://<adresse-tailnet>:<port>` dans le navigateur, et une capture.

2. **Deux jours sans action, deux nouveaux relevés.**

   ```bash
   journalctl -u cockpit-couvrir-releve.service --since "-2 days" -o short-iso --no-pager | grep -E "Starting|Finished|Failed"
   systemctl list-timers cockpit-couvrir-releve.timer
   ```

   Deux passages vers 06:00 (heure de Paris), chacun terminé ; l'en-tête de l'écran porte la date du jour, et
   l'évolution sur 7 jours montre les deux nouveaux points.

3. **Après un redémarrage, l'écran et le relevé quotidien reprennent seuls.**

   ```bash
   sudo systemctl reboot
   # une fois le VPS revenu :
   systemctl is-active cockpit-couvrir.service cockpit-couvrir-releve.timer cockpit-couvrir-recu.path
   systemctl list-timers cockpit-couvrir-releve.timer     # le prochain passage : 06:00
   systemctl show cockpit-couvrir-releve.timer -p Persistent
   sudo ss -tlnp | grep ":<port>"
   ```

   Puis le `curl` du PC du point 1 : 200.

## Désinstaller

```bash
sudo systemctl disable --now cockpit-couvrir.service cockpit-couvrir-releve.timer cockpit-couvrir-recu.path
sudo rm /etc/systemd/system/cockpit-couvrir*
sudo systemctl daemon-reload
sudo rm -r /usr/local/lib/cockpit-couvrir /var/lib/cockpit-couvrir <code>
# <donnees> garde l'historique du cockpit : le supprimer seulement si l'on n'en veut plus.
```
