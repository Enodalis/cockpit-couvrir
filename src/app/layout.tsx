import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import { titreDeLOnglet } from "@/components/libelles";
import { getReglagesDuMode } from "@/services/container";
import "./globals.css";

// Design system « Avant le jour » : Archivo pour les titres et les chiffres, Inter pour le texte.
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["600", "700"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600"] });

/** Le titre de l'onglet nomme la démonstration (lot 10) ; le mode se lit à l'exécution, pas au build. */
export function generateMetadata(): Metadata {
  return {
    title: titreDeLOnglet(getReglagesDuMode().demonstration),
    description: "Suivi de l'audience, de la monétisation et de la santé technique de Couvrir or not",
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${archivo.variable} ${inter.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
