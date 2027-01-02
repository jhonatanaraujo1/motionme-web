import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AdsTracker } from "@/components/AdsTracker";
import { CheckoutReturn } from "@/components/CheckoutReturn";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { InviteCapture } from "@/components/InviteCapture";
import { StepCounter } from "@/components/StepCounter";
import { AppProvider } from "@/context/app";
import { site } from "@/lib/site";
import "./globals.css";

// Self-host: WOFF2 latin incluídos no repositório (o build não depende de rede). Jakarta é variável (400–800).
const sans = localFont({ src: "../fonts/PlusJakartaSans-latin.woff2", weight: "400 800", style: "normal", variable: "--font-sans", display: "swap" });
const serif = localFont({ src: "../fonts/InstrumentSerif-Italic-latin.woff2", weight: "400", style: "italic", variable: "--font-serif", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — a sua foto, em movimento`, template: `%s · ${site.name}` },
  description: "Escolha uma trend, envie uma foto e receba um vídeo gerado por IA. Pague em euros, com MB WAY, cartão ou Multibanco.",
  applicationName: site.name,
  robots: { index: true, follow: true },
  openGraph: { type: "website", locale: "pt_PT", siteName: site.name, title: `${site.name}: a sua foto, em movimento`, description: "Escolha uma trend, envie uma foto e receba um vídeo gerado por IA." },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0C0B10",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-PT" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <a className="skip" href="#conteudo">
          Saltar para o conteúdo
        </a>
        <AppProvider>
          <Header />
          <CheckoutReturn />
          <InviteCapture />
          <StepCounter />
          <main id="conteudo" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <CookieBanner />
          <AdsTracker />
        </AppProvider>
      </body>
    </html>
  );
}
