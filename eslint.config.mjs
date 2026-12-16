import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Les trois couches (voir .claude/rules/) : la présentation n'appelle que les services, un service n'importe de la
// couche données que des types, la couche données n'importe aucune couche au-dessus. _test/lint/ le vérifie.
const VERS_DONNEES = "^(@/data|(\\.{1,2}/)+(.*/)?data)(/|$)";
const VERS_AU_DESSUS = "^(@/(services|app|components|cli)|(\\.{1,2}/)+(services|app|components|cli))(/|$)";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/app/**", "src/components/**", "src/cli/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: VERS_DONNEES,
              message: "La présentation n'importe pas la couche données : passer par un service (src/services).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/services/**"],
    ignores: ["src/services/container.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: VERS_DONNEES,
              allowTypeImports: true,
              message:
                "Un service n'importe de la couche données que des types ; l'implémentation se branche dans container.ts.",
            },
            {
              regex: "^(react|react-dom|next)(/|$)",
              message: "Un service est sans React ni Next : ce sont des règles pures.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/data/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: VERS_AU_DESSUS,
              message: "La couche données n'importe aucune couche au-dessus (services, écran, commandes).",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", ".claude/**"]),
]);

export default eslintConfig;
