// Medição de anúncios (Meta Pixel e Google Ads). Nada carrega sem consentimento nem sem ID configurado,
// nunca leva dados pessoais e nunca vê endereços com tokens (verificação de email, vídeos partilhados).
import { analyticsAllowed } from "@/lib/cookie-consent";
import { readSession, writeSession } from "@/lib/storage";

const match = (value: string | undefined, pattern: RegExp) => (value && pattern.test(value) ? value : null);
export const META_ID = match(process.env.NEXT_PUBLIC_META_PIXEL_ID, /^[0-9]{10,20}$/);
export const GOOGLE_ID = match(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID, /^AW-[0-9]{6,20}$/);
const GOOGLE_LABELS = {
  signup: process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL,
  purchase: process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL,
};

const PENDING_KEY = "mm_pending_purchase";

/** Páginas de venda, por lista explícita: uma rota nova não é medida sem alguém decidir. */
export function isSalesPath(path: string): boolean {
  return ["/", "/precos", "/registar", "/moedas", "/cookies"].includes(path) || path.startsWith("/t/");
}

type Fn = (...args: unknown[]) => void;
type Pixel = Fn & { callMethod?: Fn; queue?: unknown[][]; push?: Pixel; loaded?: boolean; version?: string; disablePushState?: boolean };

declare global {
  interface Window {
    fbq?: Pixel;
    _fbq?: Pixel;
    dataLayer?: unknown[];
    __mmPixel?: boolean;
    __mmGtag?: Fn;
  }
}

const consent = (value: "granted" | "denied") => ({ ad_storage: value, ad_user_data: value, ad_personalization: value, analytics_storage: value });

function addScript(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function loadTags() {
  if (META_ID && !window.__mmPixel) {
    window.__mmPixel = true;
    if (!window.fbq) {
      // Fila oficial do Meta Pixel: os eventos esperam pelo script.
      const queue: unknown[][] = [];
      const fbq: Pixel = (...args: unknown[]) => {
        if (fbq.callMethod) fbq.callMethod(...args);
        else queue.push(args);
      };
      Object.assign(fbq, { queue, push: fbq, loaded: true, version: "2.0" });
      window.fbq = fbq;
      window._fbq ??= fbq;
      addScript("https://connect.facebook.net/en_US/fbevents.js");
    }
    // Sem deteção automática de cliques, formulários nem mudanças de página.
    window.fbq.disablePushState = true;
    window.fbq("set", "autoConfig", false, META_ID);
    window.fbq("init", META_ID);
  }
  if (GOOGLE_ID && !window.__mmGtag) {
    const layer = (window.dataLayer = window.dataLayer ?? []);
    // O gtag exige o objeto `arguments`, não um array.
    window.__mmGtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      layer.push(arguments);
    } as Fn;
    window.__mmGtag("consent", "default", consent("granted"));
    window.__mmGtag("js", new Date());
    window.__mmGtag("config", GOOGLE_ID, { send_page_view: false });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ID}`);
  }
}

/** Corre a medição só com consentimento. Um bloqueador ou erro de terceiros nunca parte o funil. */
function withTags(run: () => void) {
  if (typeof window === "undefined" || (!META_ID && !GOOGLE_ID) || !analyticsAllowed()) return;
  try {
    loadTags();
    run();
  } catch {
    // medição indisponível nesta visita
  }
}

/** Aplica a escolha atual a tags já carregadas (retirar o consentimento tem efeito imediato). */
export function syncAdsConsent() {
  const value = analyticsAllowed() ? "granted" : "denied";
  window.fbq?.("consent", value === "granted" ? "grant" : "revoke");
  window.__mmGtag?.("consent", "update", consent(value));
}

const meta = (event: string, params: Record<string, unknown> = {}, eventId?: string) => {
  if (META_ID) window.fbq?.("trackSingle", META_ID, event, params, eventId ? { eventID: eventId } : undefined);
};

const google = (label: string | undefined, params: Record<string, unknown> = {}) => {
  if (GOOGLE_ID && label) window.__mmGtag?.("event", "conversion", { send_to: `${GOOGLE_ID}/${label}`, ...params });
};

export function trackPageView(path: string) {
  if (!isSalesPath(path)) return;
  withTags(() => {
    meta("PageView");
    window.__mmGtag?.("event", "page_view", { send_to: GOOGLE_ID, page_path: path });
  });
}

export function trackSignup() {
  withTags(() => {
    meta("CompleteRegistration");
    google(GOOGLE_LABELS.signup);
  });
}

interface PendingPurchase {
  id: string;
  code: string;
  value: number;
  currency: string;
}

/** Chamar antes de sair para o Stripe: guarda o pacote escolhido e marca o início do checkout. */
export function startCheckout(code: string, priceCents: number, currency: string) {
  const pending: PendingPurchase = { id: `${code}-${Date.now()}`, code, value: priceCents / 100, currency: currency.toUpperCase() };
  writeSession(PENDING_KEY, JSON.stringify(pending));
  withTags(() => meta("InitiateCheckout", { content_name: code, value: pending.value, currency: pending.currency }));
}

/** Chamar SÓ depois de o backend confirmar o pagamento como PAID. Conta uma vez: o registo é apagado. */
export function confirmPurchase() {
  const raw = readSession(PENDING_KEY);
  if (!raw) return;
  writeSession(PENDING_KEY, null);
  let pending: PendingPurchase;
  try {
    pending = JSON.parse(raw) as PendingPurchase;
  } catch {
    return;
  }
  withTags(() => {
    meta("Purchase", { content_name: pending.code, value: pending.value, currency: pending.currency }, pending.id);
    google(GOOGLE_LABELS.purchase, { value: pending.value, currency: pending.currency, transaction_id: pending.id });
  });
}
