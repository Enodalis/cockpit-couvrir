import { EcranCockpit } from "@/components/ecran-cockpit";
import { getServiceAudience } from "@/services/container";

// L'écran lit la base du cockpit à chaque visite : figé au build, il montrerait une base vide.
export const dynamic = "force-dynamic";

export default async function Page() {
  const audience = await (await getServiceAudience()).lire();
  return <EcranCockpit audience={audience} />;
}
