import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
// upgrade-insecure-requests só quando o site é servido em https (em http local quebraria os recursos).
const httpsSite = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

/**
 * CSP estática (sem nonce, para manter as páginas estáticas/CDN). 'unsafe-inline' em script-src é o custo dos
 * scripts inline do Next sem nonce; 'unsafe-eval' só em desenvolvimento (React refresh). Tudo o resto é fechado.
 * Pagamento: a navegação para checkout.stripe.com é top-level (location), não precisa de frame-src/connect-src.
 */
// Meta e Google só entram na CSP quando há um ID de anúncios configurado.
const adsOn = Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID || process.env.NEXT_PUBLIC_GOOGLE_ADS_ID);
const adsScripts = adsOn ? " https://connect.facebook.net https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net" : "";
const adsConnect = adsOn
  ? " https://www.facebook.com https://connect.facebook.net https://www.google.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net"
  : "";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${adsScripts}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${isDev ? " http://localhost:8333" : ""}`,
  `media-src 'self' blob: https:${isDev ? " http://localhost:8333" : ""}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}${adsConnect}`,
  ...(adsOn ? ["frame-src 'self' https://td.doubleclick.net https://www.facebook.com"] : []),
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self'${adsOn ? " https://www.facebook.com" : ""}`,
  "frame-ancestors 'none'",
  "worker-src 'self' blob:",
  ...(!isDev && httpsSite ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Respostas do BFF nunca são guardadas por caches intermédios, exceto o catálogo público (definido na rota).
      { source: "/api/auth/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async redirects() {
    // O backend (STRIPE_SUCCESS_URL/CANCEL_URL) pode apontar para /dashboard: o utilizador volta ao ecrã de vídeos.
    return [{ source: "/dashboard", destination: "/videos", permanent: false }];
  },
};

export default nextConfig;
