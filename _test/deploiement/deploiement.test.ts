// Le déploiement de la version personnelle sur le VPS (lot 9) : les modèles des unités systemd, le lanceur de l'écran,
// la copie du reçu de la sauvegarde, et l'absence de toute valeur réelle dans deploiement/ (le dépôt est public).
// Le comportement sur le VPS lui-même (Tailscale, redémarrage, deux jours de relevés) se prouve sur le VPS : voir
// deploiement/README.md, § « Les preuves ».
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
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
    expect(service).toContain("ExecStart=@BIBLIO@/lancer-ecran.sh @PORT@");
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

  it("recopient le reçu de la sauvegarde à chaque nouveau reçu, et avant chaque relevé", () => {
    expect(section(lire("unites/cockpit-couvrir-recu.path"), "Path")).toEqual(
      expect.arrayContaining(["PathChanged=@RECU_SOURCE@", "Unit=cockpit-couvrir-recu.service"]),
    );
    const copie = "@BIBLIO@/copier-recu.sh @RECU_SOURCE@ @UTILISATEUR_SAUVEGARDE@ @DONNEES@/recu-sauvegarde.txt @UTILISATEUR@";
    expect(section(lire("unites/cockpit-couvrir-recu.service"), "Service")).toContain(`ExecStart=${copie}`);
    // Avant le relevé, en root (« + ») et sans l'arrêter s'il manque (« - ») : la source dira alors son échec.
    expect(section(lire("unites/cockpit-couvrir-releve.service"), "Service")).toContain(`ExecStartPre=-+${copie}`);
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

  it("refuse un port invalide", () => {
    expect(lancer("100.101.102.103", "80").code).not.toBe(0);
    expect(lancer("100.101.102.103", "abc").code).not.toBe(0);
  });
});

describe.skipIf(!BASH)("la copie du reçu de la sauvegarde", () => {
  function copier(contenu: string | null) {
    const d = dossierTemporaire();
    const source = `${d}/recu.txt`;
    if (contenu !== null) writeFileSync(source, contenu);
    const dest = `${d}/recu-sauvegarde.txt`;
    // runuser lit sous l'utilisateur de la sauvegarde : le faux le vérifie, puis lance la commande demandée.
    const runuser = scriptFactice(d, "runuser", `[ "$1 $2 $3" = "-u sauvegarde --" ] || exit 9\nshift 3\nexec "$@"`);
    const chgrp = scriptFactice(d, "chgrp", "exit 0");
    const r = spawnSync(BASH!, [join(DEPLOIEMENT, "copier-recu.sh"), source, "sauvegarde", dest, "cockpit"], {
      env: { ...process.env, COCKPIT_RUNUSER: runuser, COCKPIT_CHGRP: chgrp },
      encoding: "utf8",
    });
    return { code: r.status, dest, d, erreur: r.stderr };
  }

  it("copie le reçu, lu sous l'utilisateur de la sauvegarde", () => {
    const r = copier("recu_le=2026-12-16T06:02:31Z\nfichier=aucun\n");
    expect(r.code).toBe(0);
    expect(readFileSync(r.dest, "utf8")).toBe("recu_le=2026-12-16T06:02:31Z\nfichier=aucun\n");
    expect(readdirSync(r.d).filter((n) => n.startsWith("recu-sauvegarde.txt."))).toEqual([]);
  });

  it("ne copie pas un reçu de plus de 4 Kio, et garde la copie précédente", () => {
    const r = copier("a".repeat(4097));
    expect(r.code).not.toBe(0);
    expect(existsSync(r.dest)).toBe(false);
    expect(readdirSync(r.d).filter((n) => n.startsWith("recu-sauvegarde.txt."))).toEqual([]);
  });

  it("échoue sans rien écrire quand le reçu est absent", () => {
    const r = copier(null);
    expect(r.code).not.toBe(0);
    expect(existsSync(r.dest)).toBe(false);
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

describe("les fichiers du déploiement", () => {
  it("sont en fins de ligne LF : un script ou une unité en CRLF ne tourne pas sous Linux", () => {
    for (const chemin of fichiers()) expect(readFileSync(chemin, "utf8"), chemin).not.toContain("\r");
  });

  it("commencent par #!/bin/bash et s'arrêtent à la première erreur, pour chaque script", () => {
    for (const nom of ["installer.sh", "mettre-a-jour.sh", "lancer-ecran.sh", "copier-recu.sh"]) {
      const script = lire(nom);
      expect(script.startsWith("#!/bin/bash\n"), nom).toBe(true);
      expect(script, nom).toContain("set -euo pipefail");
    }
  });
});
