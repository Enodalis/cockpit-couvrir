// Le déploiement de la version personnelle sur le VPS (lot 9) : les modèles des unités systemd, le lanceur de l'écran,
// la copie du reçu de la sauvegarde, et l'absence de toute valeur réelle dans deploiement/ (le dépôt est public).
// Le comportement sur le VPS lui-même (Tailscale, redémarrage, deux jours de relevés) se prouve sur le VPS : voir
// deploiement/README.md, § « Les preuves ».
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const DEPLOIEMENT = join(__dirname, "..", "..", "deploiement");
const lire = (chemin: string) => readFileSync(join(DEPLOIEMENT, chemin), "utf8");

/** Les lignes `Clé=valeur` d'une section d'une unité systemd. */
function section(unite: string, nom: string): string[] {
  const lignes = unite.split("\n").map((l) => l.trim());
  const debut = lignes.indexOf(`[${nom}]`);
  if (debut < 0) return [];
  const fin = lignes.findIndex((l, i) => i > debut && l.startsWith("["));
  return lignes.slice(debut + 1, fin < 0 ? undefined : fin).filter((l) => l && !l.startsWith("#"));
}

describe("les unités systemd", () => {
  it("lancent le relevé chaque jour à 06:00, heure de Paris, et rattrapent un relevé manqué au redémarrage", () => {
    const timer = section(lire("unites/cockpit-couvrir-releve.timer"), "Timer");
    expect(timer).toContain("OnCalendar=*-*-* 06:00:00 Europe/Paris");
    expect(timer).toContain("Persistent=true");
    expect(timer).toContain("Unit=cockpit-couvrir-releve.service");
    expect(section(lire("unites/cockpit-couvrir-releve.timer"), "Install")).toContain("WantedBy=timers.target");
  });

  it("font tourner le relevé en version personnelle, puis copient la base", () => {
    const service = section(lire("unites/cockpit-couvrir-releve.service"), "Service");
    expect(service).toContain("Type=oneshot");
    expect(service).toContain("User=@UTILISATEUR@");
    expect(service).toContain("Environment=COCKPIT_MODE=personnel");
    expect(service).toContain("Environment=TZ=Europe/Paris");
    expect(service).toContain("ExecStart=@PNPM@ --silent releve");
    expect(service).toContain("ExecStartPost=@PNPM@ --silent base:copier");
    expect(service).toContain("Environment=COCKPIT_DB_URL=file:@DONNEES@/cockpit.db");
  });

  it("démarrent l'écran au boot, après Tailscale, et le relancent s'il s'arrête", () => {
    const unite = lire("unites/cockpit-couvrir.service");
    expect(section(unite, "Unit")).toEqual(
      expect.arrayContaining(["After=network-online.target tailscaled.service", "Wants=network-online.target tailscaled.service"]),
    );
    const service = section(unite, "Service");
    expect(service).toContain("ExecStart=@BIBLIO@/lancer-ecran.sh @PORT@ @HOTES_ADMIS@");
    expect(service).toContain("Restart=on-failure");
    expect(service).toContain("User=@UTILISATEUR@");
    expect(service).toContain("Environment=COCKPIT_MODE=personnel");
    expect(section(unite, "Install")).toContain("WantedBy=multi-user.target");
  });

  it("ne lient jamais l'écran à toutes les adresses : seul le lanceur choisit l'adresse, celle du tailnet", () => {
    for (const nom of readdirSync(join(DEPLOIEMENT, "unites"))) {
      const unite = lire(`unites/${nom}`);
      expect(unite, nom).not.toMatch(/0\.0\.0\.0|\[::\]|next start|--hostname|\s-H\s/);
    }
  });

  it("recopient le reçu de la sauvegarde à chaque nouveau reçu, et avant chaque relevé, dans un dossier de root", () => {
    expect(section(lire("unites/cockpit-couvrir-recu.path"), "Path")).toEqual(
      expect.arrayContaining(["PathChanged=@RECU_SOURCE@", "Unit=cockpit-couvrir-recu.service"]),
    );
    const copie = "@BIBLIO@/copier-recu.sh @RECU_SOURCE@ @UTILISATEUR_SAUVEGARDE@ @RECU_COPIE@/recu-sauvegarde.txt @UTILISATEUR@";
    expect(section(lire("unites/cockpit-couvrir-recu.service"), "Service")).toContain(`ExecStart=${copie}`);
    // Avant le relevé : l'unité de la copie est tirée et attendue (Wants, After), sans arrêter le relevé si elle
    // échoue ; le relevé lui-même ne lance plus rien en root.
    const releve = lire("unites/cockpit-couvrir-releve.service");
    expect(section(releve, "Unit")).toEqual(
      expect.arrayContaining(["Wants=network-online.target cockpit-couvrir-recu.service", "After=network-online.target cockpit-couvrir-recu.service"]),
    );
    expect(releve).not.toMatch(/ExecStartPre|ExecStart[A-Za-z]*=[-@:!]*\+/);
    for (const nom of ["cockpit-couvrir.service", "cockpit-couvrir-releve.service"]) {
      expect(section(lire(`unites/${nom}`), "Service"), nom).toContain("Environment=COCKPIT_RECU_SAUVEGARDE=@RECU_COPIE@/recu-sauvegarde.txt");
    }
    for (const nom of readdirSync(join(DEPLOIEMENT, "unites"))) expect(lire(`unites/${nom}`), nom).not.toContain("@DONNEES@/recu-sauvegarde.txt");
  });

  it("bornent la durée du relevé à 15 minutes", () => {
    expect(section(lire("unites/cockpit-couvrir-releve.service"), "Service")).toContain("TimeoutStartSec=15min");
  });

  it("passent au lanceur de l'écran les noms admis de la configuration", () => {
    expect(section(lire("unites/cockpit-couvrir.service"), "Service")).toContain("ExecStart=@BIBLIO@/lancer-ecran.sh @PORT@ @HOTES_ADMIS@");
  });
});

describe("le durcissement des services (revue de sécurité)", () => {
  const SERVICES = ["cockpit-couvrir.service", "cockpit-couvrir-releve.service", "cockpit-couvrir-recu.service"];
  const COMMUNES = [
    "NoNewPrivileges=yes",
    "PrivateTmp=yes",
    "ProtectSystem=strict",
    "PrivateDevices=yes",
    "ProtectKernelTunables=yes",
    "ProtectKernelModules=yes",
    "ProtectKernelLogs=yes",
    "ProtectControlGroups=yes",
    "ProtectClock=yes",
    "ProtectHostname=yes",
    "RestrictNamespaces=yes",
    "RestrictRealtime=yes",
    "RestrictSUIDSGID=yes",
    "LockPersonality=yes",
    "SystemCallArchitectures=native",
    "SystemCallFilter=@system-service",
  ];

  it.each(SERVICES)("%s porte chaque directive de durcissement", (nom) => {
    const service = section(lire(`unites/${nom}`), "Service");
    for (const directive of COMMUNES) expect(service, directive).toContain(directive);
    expect(service.some((l) => l.startsWith("RestrictAddressFamilies="))).toBe(true);
    expect(service.some((l) => l.startsWith("CapabilityBoundingSet="))).toBe(true);
    expect(service.some((l) => l.startsWith("ReadWritePaths="))).toBe(true);
  });

  it("n'emploie jamais MemoryDenyWriteExecute, qui casse le JIT de V8", () => {
    // Les commentaires peuvent le nommer, pour dire pourquoi il manque ; aucune directive ne l'emploie.
    for (const nom of readdirSync(join(DEPLOIEMENT, "unites"))) {
      const directives = lire(`unites/${nom}`).split("\n").filter((l) => !l.trim().startsWith("#"));
      expect(directives.join("\n"), nom).not.toMatch(/MemoryDenyWriteExecute/);
    }
  });

  it("ne donne aucune capacité aux deux services du cockpit, et seulement ce qu'il faut à runuser pour la copie du reçu", () => {
    for (const nom of ["cockpit-couvrir.service", "cockpit-couvrir-releve.service"]) {
      const service = section(lire(`unites/${nom}`), "Service");
      expect(service, nom).toContain("CapabilityBoundingSet=");
      expect(service, nom).toContain("RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK");
      expect(service, nom).toContain("ProtectHome=yes");
    }
    const recu = section(lire("unites/cockpit-couvrir-recu.service"), "Service");
    expect(recu).toContain("CapabilityBoundingSet=CAP_SETUID CAP_SETGID CAP_CHOWN CAP_AUDIT_WRITE");
    expect(recu).toContain("ReadWritePaths=@RECU_COPIE@");
  });

  it("n'ouvre en écriture que les données, la build et le dossier du compte", () => {
    expect(section(lire("unites/cockpit-couvrir.service"), "Service")).toContain("ReadWritePaths=@DONNEES@ @MAISON@ -@CODE@/.next");
    expect(section(lire("unites/cockpit-couvrir-releve.service"), "Service")).toContain("ReadWritePaths=@DONNEES@ @MAISON@");
  });
});

/** Git Bash sous Windows (jamais le bash de WSL), bash ailleurs ; null s'il n'y en a pas. */
function trouverBash(): string | null {
  const candidat = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
  const essai = spawnSync(candidat, ["-c", "echo ok"]);
  return essai.status === 0 ? candidat : null;
}
const BASH = trouverBash();

const dossiers: string[] = [];
afterEach(() => {
  for (const d of dossiers.splice(0)) rmSync(d, { recursive: true, force: true });
});
const dossierTemporaire = () => {
  const d = mkdtempSync(join(tmpdir(), "cockpit-deploiement-")).replaceAll("\\", "/");
  dossiers.push(d);
  return d;
};
const scriptFactice = (dossier: string, nom: string, corps: string) => {
  const chemin = `${dossier}/${nom}`;
  writeFileSync(chemin, `#!/bin/bash\n${corps}\n`, { mode: 0o755 });
  return chemin;
};

describe.skipIf(!BASH)("le lanceur de l'écran", () => {
  function lancer(adresse: string, port = "3080") {
    const d = dossierTemporaire();
    const tailscale = scriptFactice(d, "tailscale", `[ "$1 $2" = "ip -4" ] && printf '%s\\n' '${adresse}'`);
    const next = scriptFactice(d, "next", `echo "next $*"`);
    const r = spawnSync(BASH!, [join(DEPLOIEMENT, "lancer-ecran.sh"), port], {
      env: { ...process.env, COCKPIT_TAILSCALE: tailscale, COCKPIT_NEXT: next, COCKPIT_ATTENTE: "1" },
      encoding: "utf8",
    });
    return { code: r.status, sortie: r.stdout.trim(), erreur: r.stderr };
  }

  it("lance next start sur l'adresse tailnet du VPS seulement", () => {
    expect(lancer("100.101.102.103")).toMatchObject({ code: 0, sortie: "next start -H 100.101.102.103 -p 3080" });
    expect(lancer("100.64.0.1").sortie).toBe("next start -H 100.64.0.1 -p 3080");
    expect(lancer("100.127.255.254").sortie).toBe("next start -H 100.127.255.254 -p 3080");
  });

  it.each([
    ["toutes les adresses", "0.0.0.0"],
    ["une adresse publique", "203.0.113.7"],
    ["une adresse hors de la plage du tailnet", "100.128.0.1"],
    ["la boucle locale", "127.0.0.1"],
    ["aucune adresse", ""],
    ["une adresse mal formée", "100.101.102"],
  ])("refuse de démarrer sur %s", (_, adresse) => {
    const r = lancer(adresse);
    expect(r.code).not.toBe(0);
    expect(r.sortie).toBe("");
    expect(r.erreur).toContain("l'écran ne démarre pas");
  });

  it("donne à l'écran les hôtes admis : l'adresse tailnet et son port, puis chaque nom de HOTES_ADMIS", () => {
    const d = dossierTemporaire();
    const tailscale = scriptFactice(d, "tailscale", `[ "$1 $2" = "ip -4" ] && echo 100.101.102.103`);
    const next = scriptFactice(d, "next", `echo "hotes=$COCKPIT_HOTES_ADMIS"`);
    const lancer = (...args: string[]) =>
      spawnSync(BASH!, [join(DEPLOIEMENT, "lancer-ecran.sh"), ...args], {
        env: { ...process.env, COCKPIT_TAILSCALE: tailscale, COCKPIT_NEXT: next, COCKPIT_ATTENTE: "1" },
        encoding: "utf8",
      });
    expect(lancer("3080").stdout.trim()).toBe("hotes=100.101.102.103:3080");
    expect(lancer("3080", "ecran,ecran.exemple").stdout.trim()).toBe("hotes=100.101.102.103:3080,ecran:3080,ecran.exemple:3080");
    for (const mauvais of ["ecran:80", "a b", "ecran;id", "*.exemple", ",", "ecran,,x"]) {
      const r = lancer("3080", mauvais);
      expect(r.status, mauvais).not.toBe(0);
      expect(r.stderr, mauvais).toContain("l'écran ne démarre pas");
    }
  });

  it("refuse un port invalide", () => {
    expect(lancer("100.101.102.103", "80").code).not.toBe(0);
    expect(lancer("100.101.102.103", "abc").code).not.toBe(0);
  });
});

describe.skipIf(!BASH)("la copie du reçu de la sauvegarde", () => {
  const RECU = "recu_le=2026-12-16T06:02:31Z\nfichier=aucun\n";
  /**
   * Lance la copie : le reçu (`contenu`, ou rien), dans un dossier de copie (par défaut `copies`, 750, à soi ; ou celui
   * que `dossierDeCopie` prépare).
   */
  function copier(contenu: string | null, { dossierDeCopie, source }: { dossierDeCopie?: (d: string) => string; source?: (d: string) => string } = {}) {
    const d = dossierTemporaire();
    const recu = source ? source(d) : `${d}/recu.txt`;
    if (!source && contenu !== null) writeFileSync(recu, contenu);
    let copies = `${d}/copies`;
    if (dossierDeCopie) copies = dossierDeCopie(d);
    else mkdirSync(copies, { mode: 0o750 });
    const dest = `${copies}/recu-sauvegarde.txt`;
    // runuser lit sous l'utilisateur de la sauvegarde : le faux le vérifie, puis lance la commande demandée.
    const runuser = scriptFactice(d, "runuser", `[ "$1 $2 $3" = "-u sauvegarde --" ] || exit 9\nshift 3\nexec "$@"`);
    const chgrp = scriptFactice(d, "chgrp", "exit 0");
    const r = spawnSync(BASH!, [join(DEPLOIEMENT, "copier-recu.sh"), recu, "sauvegarde", dest, "cockpit"], {
      env: { ...process.env, COCKPIT_RUNUSER: runuser, COCKPIT_CHGRP: chgrp },
      encoding: "utf8",
      timeout: 30_000,
    });
    return { code: r.status, dest, d, copies, erreur: r.stderr };
  }
  const provisoires = (dossier: string) => readdirSync(dossier).filter((n) => n !== "recu-sauvegarde.txt");

  it("copie le reçu, lu sous l'utilisateur de la sauvegarde, dans le dossier de la copie", () => {
    const r = copier(RECU);
    expect(r.erreur).toBe("");
    expect(r.code).toBe(0);
    expect(readFileSync(r.dest, "utf8")).toBe(RECU);
    expect(provisoires(r.copies)).toEqual([]);
  });

  it("ne copie pas un reçu de plus de 4 Kio, et garde la copie précédente", () => {
    const r = copier("a".repeat(4097));
    expect(r.code).not.toBe(0);
    expect(existsSync(r.dest)).toBe(false);
    expect(provisoires(r.copies)).toEqual([]);
  });

  it("échoue sans rien écrire quand le reçu est absent", () => {
    const r = copier(null);
    expect(r.code).not.toBe(0);
    expect(existsSync(r.dest)).toBe(false);
  });

  it("refuse un reçu qui n'est pas un fichier ordinaire (un dossier)", () => {
    const r = copier(null, {
      source: (d) => {
        mkdirSync(`${d}/recu.txt`);
        return `${d}/recu.txt`;
      },
    });
    expect(r.code).not.toBe(0);
    expect(r.erreur).toContain("n'est pas un fichier ordinaire");
    expect(existsSync(r.dest)).toBe(false);
  });

  it.skipIf(process.platform === "win32")("refuse un tube nommé posé à la place du reçu, sans bloquer", () => {
    const r = copier(null, {
      source: (d) => {
        expect(spawnSync("mkfifo", [`${d}/recu.txt`]).status).toBe(0);
        return `${d}/recu.txt`;
      },
    });
    expect(r.code).not.toBe(0);
    expect(existsSync(r.dest)).toBe(false);
  });

  it("refuse un dossier de copie absent", () => {
    const r = copier(RECU, { dossierDeCopie: (d) => `${d}/absent` });
    expect(r.code).not.toBe(0);
    expect(r.erreur).toContain("dossier de la copie");
  });

  it.skipIf(process.platform === "win32")("refuse un dossier de copie qu'un autre compte peut modifier, ou qui est un lien", () => {
    const ouvert = copier(RECU, {
      dossierDeCopie: (d) => {
        mkdirSync(`${d}/copies`);
        chmodSync(`${d}/copies`, 0o770);
        return `${d}/copies`;
      },
    });
    expect(ouvert.code).not.toBe(0);
    expect(ouvert.erreur).toContain("dossier de la copie");
    const lien = copier(RECU, {
      dossierDeCopie: (d) => {
        mkdirSync(`${d}/vrai`, { mode: 0o750 });
        symlinkSync(`${d}/vrai`, `${d}/copies`);
        return `${d}/copies`;
      },
    });
    expect(lien.code).not.toBe(0);
    expect(readdirSync(`${lien.d}/vrai`)).toEqual([]);
  });

  it("lit le reçu sous un délai de 10 s : un tube ou un disque bloqué ne retient pas root", () => {
    expect(lire("copier-recu.sh")).toMatch(/timeout 10 "\$RUNUSER" -u "\$UTILISATEUR_SAUVEGARDE" -- head/);
  });
});

/** Tous les fichiers de deploiement/, sous-dossiers compris. */
function fichiers(dossier = DEPLOIEMENT): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
  });
}

describe("deploiement/, dans un dépôt public", () => {
  it("ne contient aucune adresse IP réelle, aucun nom du tailnet, aucun chemin du NAS, aucune adresse de compte", () => {
    for (const chemin of fichiers()) {
      const contenu = readFileSync(chemin, "utf8");
      const ipv4 = contenu.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) ?? [];
      // Admises : la plage du tailnet (la règle du lanceur), et les adresses de documentation (RFC 5737).
      const admises = (ip: string) => ip === "100.64.0.0" || ip === "127.0.0.1" || ip === "0.0.0.0" || /^(192\.0\.2|198\.51\.100|203\.0\.113)\./.test(ip);
      expect(ipv4.filter((ip) => !admises(ip)), chemin).toEqual([]);
      expect(contenu, chemin).not.toMatch(/\b(?:2[0-9a-f]{3}|fd7a):[0-9a-f]{0,4}:/i);
      expect(contenu, chemin).not.toMatch(/\.ts\.net\b|\/volume\d|\\\\\d|\/home\/[a-z]/i);
      expect(contenu, chemin).not.toMatch(/[\w.-]+@[\w-]+\.[a-z]{2,}/i);
    }
  });

  it("laisse chaque valeur propre au VPS à remplir dans le modèle de configuration", () => {
    const affectations = lire("deploiement.conf.exemple")
      .split("\n")
      .filter((l) => /^[A-Z_]+=/.test(l));
    expect(affectations.map((l) => l.split("=")[0])).toEqual([
      "DEPOT",
      "UTILISATEUR",
      "CODE",
      "DONNEES",
      "PORT",
      "RECU_SOURCE",
      "UTILISATEUR_SAUVEGARDE",
      "NODE_DOSSIER",
      "HOTES_ADMIS",
    ]);
    for (const ligne of affectations) expect(ligne, ligne).toMatch(/^[A-Z_]+=$/);
  });
});

describe("l'installation", () => {
  it("remplace chaque valeur des modèles d'unités", () => {
    const installer = lire("installer.sh");
    const valeurs = new Set(
      readdirSync(join(DEPLOIEMENT, "unites")).flatMap((nom) => lire(`unites/${nom}`).match(/@[A-Z_]+@/g) ?? []),
    );
    expect(valeurs.size).toBeGreaterThan(0);
    for (const valeur of valeurs) expect(installer, valeur).toContain(`s|${valeur}|`);
  });

  it("vérifie, à la fin, qu'aucune valeur n'est restée à remplacer", () => {
    expect(lire("installer.sh")).toContain("une valeur n'a pas été remplacée");
  });

  // Depuis le lot 12, `/` redirige vers une section : la vérification de la mise à jour suit la redirection.
  it("vérifie, après une mise à jour, que l'écran répond en suivant la redirection de /", () => {
    expect(lire("mettre-a-jour.sh")).toMatch(/curl -sL? -L|curl -s -L|curl -sL/);
  });

  // Le VPS peut porter d'autres applications sur un autre Node : le cockpit a le sien (Node 24), dans NODE_DOSSIER,
  // et ne touche jamais au Node du système.
  it("fait tourner le cockpit sur son propre Node, jamais sur celui du système", () => {
    for (const nom of ["cockpit-couvrir.service", "cockpit-couvrir-releve.service"]) {
      const service = section(lire(`unites/${nom}`), "Service");
      expect(service, nom).toContain("Environment=PATH=@CHEMIN@");
    }
    for (const script of ["installer.sh", "mettre-a-jour.sh"]) {
      const contenu = lire(script);
      expect(contenu, script).toContain('CHEMIN="$NODE_DOSSIER/bin:');
      expect(contenu, script).toMatch(/runuser -u "\$UTILISATEUR" -- env PATH="\$CHEMIN"/);
    }
    const installer = lire("installer.sh");
    expect(installer).toContain('PNPM="$NODE_DOSSIER/bin/pnpm"');
    expect(installer).toContain("NODE_DOSSIER doit contenir Node 24 ou plus");
  });
});

describe("l'installation et la mise à jour, revue de sécurité", () => {
  it("installe scripts et modèles depuis une copie de root du commit installé, jamais depuis le clone du compte", () => {
    const installer = lire("installer.sh");
    expect(installer).not.toMatch(/install [^\n]*"?\$CODE"?\/deploiement/);
    expect(installer).toContain("COPIE_ROOT=$(mktemp -d)");
    expect(installer).toContain('git clone --quiet --no-checkout -- "$DEPOT" "$COPIE_ROOT/depot"');
    expect(installer).toContain('git -C "$COPIE_ROOT/depot" archive "$commit" deploiement | tar -x -C "$COPIE_ROOT/copie"');
    expect(installer).toContain('install -o root -g root -m 755 "$SOURCE_DEPLOIEMENT/$script" "$BIBLIO/$script"');
  });

  it("lit le commit et l'état de deploiement/ sous le compte du cockpit, et refuse une copie modifiée ou un lien", () => {
    const installer = lire("installer.sh");
    expect(installer).toContain('sous_le_cockpit git -C "$CODE" status --porcelain -- deploiement/');
    expect(installer).toContain('commit=$(sous_le_cockpit git -C "$CODE" rev-parse HEAD)');
    expect(installer).toContain("[[ $commit =~ ^[0-9a-f]{40}([0-9a-f]{24})?$ ]]");
    expect(installer).toContain('find "$SOURCE_DEPLOIEMENT" ! -type d ! -type f');
    // Root ne lance jamais git dans le clone du compte du cockpit (ses réglages pourraient y faire tourner une commande).
    for (const ligne of installer.split("\n").filter((l) => /\bgit (-C|clone|archive|status|rev-parse|fetch|merge|reset|diff)\b/.test(l) && /\$CODE/.test(l) && !l.trim().startsWith("#"))) {
      expect(ligne, ligne).toMatch(/sous_le_cockpit git/);
    }
  });

  it("crée le dossier de la copie du reçu, à root, lisible par le groupe du cockpit", () => {
    const installer = lire("installer.sh");
    expect(installer).toContain("RECU_COPIE=/var/lib/cockpit-couvrir-recu");
    expect(installer).toContain('install -d -o root -g "$UTILISATEUR" -m 750 "$RECU_COPIE"');
  });

  it("valide HOTES_ADMIS : des noms séparés par des virgules, ou rien", () => {
    expect(lire("installer.sh")).toContain("HOTES_ADMIS doit être une liste de noms séparés par des virgules");
  });

  it("fait, avant toute mise à jour, les mêmes contrôles de la configuration que l'installation", () => {
    const maj = lire("mettre-a-jour.sh");
    expect(maj).toContain('[ -f "$CONF" ] || arreter');
    expect(maj).toContain('[ "$(stat -c %U "$CONF")" = root ] || arreter');
    expect(maj).toContain('case "$(stat -c %A "$CONF")" in ?????w???? | ????????w?) arreter');
    expect(maj).toContain("[[ $UTILISATEUR =~ ^[a-z_][a-z0-9_-]{0,30}$ ]] || arreter");
    expect(maj).toContain("[[ $PORT =~ ^[0-9]{4,5}$ ]] && ((PORT >= 1024 && PORT <= 65535)) || arreter");
    expect(maj).toContain('for chemin in "$CODE" "$NODE_DOSSIER"; do');
    expect(maj).toContain('[ -x "$NODE_DOSSIER/bin/node" ] || arreter');
  });

  it("relance l'écran même si la reconstruction de la version d'avant échoue aussi", () => {
    const maj = lire("mettre-a-jour.sh");
    const retour = maj.slice(maj.indexOf("la build de $apres a échoué"));
    const aussi = retour.indexOf("la reconstruction de $avant a aussi échoué");
    expect(aussi).toBeGreaterThan(0);
    expect(retour.indexOf("systemctl start cockpit-couvrir.service")).toBeGreaterThan(aussi);
    expect(retour.slice(0, retour.indexOf("systemctl start cockpit-couvrir.service"))).toMatch(/if ! construire; then/);
  });
});

describe("les fichiers du déploiement", () => {
  it("sont en fins de ligne LF : un script ou une unité en CRLF ne tourne pas sous Linux", () => {
    for (const chemin of fichiers()) expect(readFileSync(chemin, "utf8"), chemin).not.toContain("\r");
  });

  it.skipIf(!BASH)("passent bash -n, pour chaque script", () => {
    for (const nom of ["installer.sh", "mettre-a-jour.sh", "lancer-ecran.sh", "copier-recu.sh"]) {
      const r = spawnSync(BASH!, ["-n", join(DEPLOIEMENT, nom)], { encoding: "utf8" });
      expect(r.status, `${nom} : ${r.stderr}`).toBe(0);
    }
  });

  it("commencent par #!/bin/bash et s'arrêtent à la première erreur, pour chaque script", () => {
    for (const nom of ["installer.sh", "mettre-a-jour.sh", "lancer-ecran.sh", "copier-recu.sh"]) {
      const script = lire(nom);
      expect(script.startsWith("#!/bin/bash\n"), nom).toBe(true);
      expect(script, nom).toContain("set -euo pipefail");
    }
  });
});
