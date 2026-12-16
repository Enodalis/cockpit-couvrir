import { EcranCockpit } from "@/components/ecran-cockpit";
import { getServiceAudience, getServiceMonetisation } from "@/services/container";

// L'écran lit la base du cockpit à chaque visite : figé au build, il montrerait une base vide.
export const dynamic = "force-dynamic";

export default async function Page() {
  const [audience, monetisation] = await Promise.all([
    getServiceAudience().then((s) => s.lire()),
    getServiceMonetisation().then((s) => s.lire()),
  ]);
  return <EcranCockpit audience={audience} monetisation={monetisation} />;
}
