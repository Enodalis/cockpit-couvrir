import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Alias `@/*` du tsconfig, résolus nativement par Vite.
  resolve: { tsconfigPaths: true },
  test: {
    // En Node par défaut : un test de composant passe en jsdom avec `// @vitest-environment jsdom` en tête.
    environment: "node",
    // Les tests vivent à part, dans _test/, qui reprend l'arborescence de src/.
    include: ["_test/**/*.test.{ts,tsx}"],
  },
});
