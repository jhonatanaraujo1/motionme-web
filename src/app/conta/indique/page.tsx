import type { Metadata } from "next";
import { ReferralScreen } from "@/components/Referral";
import { site } from "@/lib/site";

// absolute: o título em texto do layout da conta anula o modelo "%s · marca" para as páginas abaixo dele.
export const metadata: Metadata = { title: { absolute: `Indique e ganhe · ${site.name}` } };

export default function Page() {
  return <ReferralScreen />;
}
