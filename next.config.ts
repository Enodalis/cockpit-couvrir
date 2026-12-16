import type { NextConfig } from "next";

/**
 * Les en-têtes de sécurité de toutes les routes : l'écran ne se laisse encadrer par aucun site, le navigateur ne devine
 * pas le type d'un fichier, l'adresse de l'écran ne part pas vers un autre site, et aucune fonction sensible du
 * navigateur n'est permise.
 */
const ENTETES_DE_SECURITE = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: ENTETES_DE_SECURITE }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
