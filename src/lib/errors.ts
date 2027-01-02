/** Mapeia erros da API (ProblemDetail com `code`) para mensagens úteis em pt-PT. Sem rede = código NETWORK. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly fields: Record<string, string>;

  constructor(status: number, code: string, detail = "", fields: Record<string, string> = {}) {
    super(detail || code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.fields = fields;
  }
}

export type ErrorContext = "login" | "code" | "password" | "delete" | "upload" | "video" | "generate" | "checkout" | "generic";

const FIELD_MESSAGES: Record<string, string> = {
  email: "Indique um email válido.",
  password: "A palavra-passe deve ter entre 12 e 72 caracteres.",
  newPassword: "A nova palavra-passe deve ter entre 12 e 72 caracteres.",
  currentPassword: "Indique a palavra-passe atual.",
  fullName: "Indique o nome completo.",
  phone: "Telemóvel inválido.",
  nif: "NIF inválido.",
  code: "O código tem 6 dígitos.",
  packageCode: "Escolha um pacote.",
  token: "Link inválido.",
  referralCode: "Este código de convite não é válido. Corrija-o ou deixe o campo vazio.",
};

/** Mensagem por campo (erros de validação 400). */
export function fieldMessages(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError)) return {};
  const out: Record<string, string> = {};
  for (const field of Object.keys(err.fields)) out[field] = FIELD_MESSAGES[field] ?? "Valor inválido.";
  if (err.code === "INVALID_PHONE") out.phone = FIELD_MESSAGES.phone ?? "";
  if (err.code === "INVALID_NIF") out.nif = FIELD_MESSAGES.nif ?? "";
  if (err.code === "INVALID_REFERRAL_CODE") out.referralCode = FIELD_MESSAGES.referralCode ?? "";
  if (err.code === "INVALID_NAME") out.fullName = "Indique nome e apelido.";
  if (err.code === "BAD_REQUEST") {
    const d = err.detail.toLowerCase();
    if (d.startsWith("phone:")) out.phone = FIELD_MESSAGES.phone ?? "";
    if (d.startsWith("nif:")) out.nif = FIELD_MESSAGES.nif ?? "";
    if (d.startsWith("fullname:")) out.fullName = "Indique nome e apelido.";
  }
  return out;
}

export function messageFor(err: unknown, ctx: ErrorContext = "generic"): string {
  if (!(err instanceof ApiError)) return "Algo correu mal. Tente de novo.";
  const { status, code } = err;
  const detail = err.detail.toLowerCase();

  if (code === "NETWORK" || status === 0) return "Sem ligação. Verifique a internet e tente de novo.";
  if (code === "BACKEND_UNAVAILABLE" || status === 502 || status === 503 || status === 504) {
    return ctx === "checkout"
      ? "O pagamento está indisponível neste momento. Não foi cobrado nada. Tente dentro de instantes."
      : "O serviço está temporariamente indisponível. Tente dentro de instantes.";
  }
  if (code === "EXTERNAL_SERVICE_ERROR") return "O pagamento está indisponível neste momento. Não foi cobrado nada. Tente dentro de instantes.";
  if (code === "EMAIL_NOT_VERIFIED") return "O seu email ainda não está confirmado. Entre com um código por email.";
  if (code === "TOO_MANY_REQUESTS" || status === 429) {
    return ctx === "login"
      ? "Demasiadas tentativas. Por segurança, aguarde 15 minutos e tente de novo."
      : ctx === "code"
      ? "Pediu ou tentou demasiados códigos. Por segurança, espere um pouco e tente de novo."
      : "Demasiados pedidos. Aguarde um momento e tente de novo.";
  }
  if (code === "INSUFFICIENT_COINS" || status === 402) return "Não tem moedas suficientes para este vídeo.";
  if (code === "CONSENT_REQUIRED") return "Antes de gerar, precisa de aceitar o consentimento.";
  if (code === "PERSON_PICK_NOT_AVAILABLE") return "A escolha da pessoa não está disponível neste momento. Recarregue a página e tente de novo. Não foi cobrado nada.";
  if (code === "PERSON_DUPLICATED" || code === "TOO_MANY_PEOPLE") return "Há fotos a mais ou repetidas para este vídeo. Confira uma foto por pessoa e tente de novo. Não foi cobrado nada.";
  if (code === "PERSON_NOT_FOUND") return "Essa pessoa já não faz parte deste trend. Escolha outra. Não foi cobrado nada.";
  if (code === "PAYLOAD_TOO_LARGE" || status === 413) return ctx === "video" ? "O vídeo é demasiado grande. Corte-o e tente de novo." : "O ficheiro é demasiado grande. Use uma foto mais leve.";
  if (code === "UNSUPPORTED_FILE_TYPE" && ctx === "video") return "Esse formato não é suportado. Use um vídeo MP4 ou MOV.";
  if (code === "IDEMPOTENCY_CONFLICT" || code === "CONFLICT") return "Esta operação já foi registada ou está em curso.";
  if (code === "FORBIDDEN_ORIGIN") return "Pedido recusado por segurança. Recarregue a página.";

  if (code === "UNAUTHORIZED" || code === "NO_SESSION" || status === 401) {
    if (ctx === "login") return "Email ou palavra-passe incorretos.";
    if (ctx === "password") return "A palavra-passe atual está incorreta.";
    if (ctx === "delete") return "Palavra-passe incorreta.";
    return "A sua sessão terminou. Entre de novo.";
  }
  if (code === "NOT_FOUND" || status === 404) {
    if (detail.includes("template")) return "Esta trend já não está disponível.";
    if (detail.includes("not ready")) return "Este vídeo ainda não pode ser partilhado. Tente de novo daqui a pouco.";
    if (detail.includes("asset")) return "Não encontrámos a foto enviada. Volte a escolher a foto.";
    return "Não encontrámos o que procura.";
  }
  if (code === "VALIDATION_ERROR") return "Verifique os campos assinalados.";

  // Códigos estáveis do backend primeiro; o texto (detail) fica só como último recurso.
  const byCode: Record<string, string> = {
    INVALID_LOGIN_CODE: "O código não está certo ou já expirou. Veja o email mais recente ou peça outro.",
    INVALID_RESET_CODE: "Código inválido ou expirado. Peça um novo código.",
    INVALID_TOKEN: "Este link é inválido ou já expirou. Peça um novo.",
    PASSWORD_TOO_LONG: "A palavra-passe é demasiado longa (máximo 72 caracteres).",
    PASSWORD_EQUALS_EMAIL: "A palavra-passe não pode ser igual ao email.",
    WITHDRAWAL_WAIVER_REQUIRED: "Para pagar, tem de aceitar a renúncia ao direito de livre resolução de 14 dias.",
    INVALID_PHONE: "Telemóvel inválido. Use o formato +351 9XX XXX XXX.",
    INVALID_NIF: "NIF inválido. Confirme os dígitos.",
    INVALID_NAME: "Indique nome e apelido.",
    UNSUPPORTED_FILE_TYPE: "Esse formato não é suportado. Use JPEG ou PNG.",
    INVALID_IMAGE: "Não conseguimos ler esta foto. Use JPEG ou PNG.",
    INVALID_REFERRAL_CODE: "O código de convite não é válido. Corrija-o ou deixe o campo vazio.",
    REFERRAL_NOT_AVAILABLE: "O programa Indique e ganhe não está disponível neste momento.",
    FACE_SWAP_NOT_AVAILABLE: "Trocar o rosto no seu vídeo não está disponível neste momento. Não foi cobrado nada.",
    VIDEO_TOO_SHORT: "O vídeo é curto demais. Escolha um vídeo mais comprido.",
    VIDEO_UNREADABLE: "Não conseguimos ler este vídeo. Escolha outro, gravado com a câmara do telemóvel.",
    UPLOAD_INCOMPLETE: "O vídeo não chegou completo. Tente enviá-lo de novo.",
    FACE_CHECK_REQUIRED: "A verificação deste vídeo já não é válida. Envie o vídeo e a foto outra vez. Não foi cobrado nada.",
    FACE_CHECK_USED: "Este vídeo já foi pedido. Veja o estado em Vídeos.",
    DECLARATION_OUTDATED: "O texto da declaração mudou. Recarregue a página e leia-o de novo.",
    ACCOUNT_BLOCKED: "A sua conta está em revisão. Contacte o apoio.",
  };
  if (byCode[code]) return byCode[code];
  if (code === "BAD_REQUEST" || status === 400) {
    if (detail.includes("invalid or expired code")) return "Código inválido ou expirado. Peça um novo código.";
    if (detail.includes("invalid or expired token")) return "Este link é inválido ou já expirou. Peça um novo.";
    if (detail.includes("webp")) return "Esse formato não é suportado. Use JPEG ou PNG.";
    if (detail.includes("unsupported file type") || detail.includes("invalid or unsupported image") || detail.includes("does not match") || detail.includes("empty file") || detail.includes("dimensions")) {
      return "Não conseguimos ler esta foto. Use JPEG ou PNG.";
    }
    if (detail.includes("password must not equal")) return "A palavra-passe não pode ser igual ao email.";
    if (detail.includes("72 bytes")) return "A palavra-passe é demasiado longa (máximo 72 caracteres).";
    if (detail.includes("withdrawal waiver")) return "Para pagar, tem de aceitar a renúncia ao direito de livre resolução de 14 dias.";
    if (detail.startsWith("phone:")) return "Telemóvel inválido. Use o formato +351 9XX XXX XXX.";
    if (detail.startsWith("nif:")) return "NIF inválido. Confirme os dígitos.";
    if (detail.startsWith("fullname:")) return "Indique nome e apelido.";
    if (detail.includes("consent version")) return "O texto do consentimento mudou. Recarregue a página.";
    return "Pedido inválido. Confirme os dados e tente de novo.";
  }
  if (status >= 500) return "Algo falhou do nosso lado. Tente de novo dentro de instantes.";
  return "Algo correu mal. Tente de novo.";
}
