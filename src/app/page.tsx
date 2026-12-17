import { redirect } from "next/navigation";
import { adresseDeSection } from "@/services/sections";

// La redirection dépend de la période de l'adresse : jamais figée au build.
export const dynamic = "force-dynamic";

/** `/` mène à la première section, Téléchargements (lot 12), la période gardée (`/?periode=7`). */
export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string | string[] }> }) {
  const { periode } = await searchParams;
  redirect(adresseDeSection("telechargements", periode));
}
