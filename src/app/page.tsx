import { PublicLanding } from "@/components/PublicLanding";
import { isAppConfigured } from "@/lib/config";

export default function HomePage() {
  return <PublicLanding configured={isAppConfigured()} />;
}
