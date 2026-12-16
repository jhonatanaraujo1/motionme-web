# MotionMe Web

Front-end (Next.js 16 App Router, TypeScript strict, React 19) do MotionMe. Mercado: Portugal, pt-PT, EUR com IVA incluído. Deploy alvo: Vercel.

## Correr

```bash
cp .env.example .env.local   # preencher API_BASE_URL
npm install
npm run dev                  # http://localhost:3000
npm run typecheck && npm run lint && npm test && npm run build
```

Requer o backend a correr (`API_BASE_URL`, por omissão `http://localhost:8080` em desenvolvimento).

## Variáveis

| Variável | Onde | Para quê |
|---|---|---|
| `API_BASE_URL` | só servidor | Base do backend (sem `/api/v1`). Em produção tem de ser `https` (http só para localhost). Nunca chega ao browser. |
| `NEXT_PUBLIC_SITE_URL` | build | URL público (metadados; ativa `upgrade-insecure-requests` se for https). |
| `NEXT_PUBLIC_LEGAL_NAME/NIF/ADDRESS`, `NEXT_PUBLIC_CONTACT_EMAIL` | build | Dados legais no rodapé e páginas legais. Preencher antes do lançamento. |

Sem segredos no código. O Stripe é 100% do backend (o front só recebe a URL do Checkout hospedado).

## Decisões

- **Sessão (BFF).** O browser nunca vê o refresh token: `/api/auth/login|refresh|logout` guardam-no num cookie `mm_rt` httpOnly, Secure (produção), SameSite=Lax, `Path=/api/auth`. O access JWT (15 min) vive só em memória (`src/lib/api/client.ts`), renovado em modo single-flight (Web Locks entre separadores, porque o backend rotaciona e revoga a sessão se um token consumido for reutilizado) antes de expirar e em 401. Falha transitória na renovação não apaga o cookie. Rotas de sessão exigem `Origin` da própria origem.
- **Proxy `/api/v1/[...path]`.** Allowlist explícita de método+rota (não é proxy aberto); login/refresh/logout não passam por aqui. Encaminha `Authorization` e o IP do cliente (`X-Forwarded-For`, o backend limita por IP e regista o IP do consentimento). Catálogo público sem token é cacheável no CDN (60 s).
- **Fotos grandes.** Funções serverless da Vercel aceitam ~4,5 MB por pedido; o produto aceita 10 MB. O cliente valida (JPEG/PNG/WebP/HEIC até 10 MB) e recodifica para JPEG (máx. 2048 px) quando a foto passa 3,5 MB. Alternativa se se quiser o original: upload direto ao backend com CORS.
- **Compra.** Folha com 3 pacotes do `GET /coin-packages`, caixa obrigatória de renúncia aos 14 dias, `POST /payments/checkout` com `withdrawalWaiver=true`, só se segue para URLs `https://*.stripe.com`. No regresso (`?checkout=success|cancel`, também via `/dashboard`) o saldo é consultado até subir: **as moedas só vêm do webhook**, o front nunca credita. Antes de sair, a foto escolhida fica no IndexedDB do próprio dispositivo (expira em 1 h, apagada ao usar) para voltar à mesma tela intacta.
- **Cálculo de custo.** O botão soma `MOTION_TRANSFER[_SCRIPT]` + `SCENERY_ADDON` de `GET /pricing` apenas para mostrar; quem cobra é o backend.
- **CSP.** Em `next.config.ts`, sem `unsafe-eval` em produção. `script-src 'unsafe-inline'` é o custo de manter páginas estáticas sem nonce por pedido (nonce exigiria renderização dinâmica de tudo).
- **Cookies.** Só essenciais. O banner tem Recusar e Aceitar com o mesmo peso; `analyticsAllowed()` (`src/lib/cookie-consent.ts`) é o único portão para qualquer medição futura. A preferência (não sensível) vai para localStorage; tokens nunca (regra de lint).
- **Páginas legais.** Versão de trabalho em pt-PT com aviso visível de revisão jurídica; dados da entidade via env.
- **Sem spinner.** Skeletons em todos os carregamentos.

## Pontos em aberto no backend (impactam o front)

1. `GET /coin-packages` e `GET /pricing` exigem sessão (`SecurityConfig`: só `GET /templates` é público). Sem sessão a landing não mostra pacotes e o botão diz "Gerar vídeo" sem custo até entrar. Tornar ambos públicos (são só leitura, sem dados do utilizador) resolve a promessa "custo sempre visível".
2. `STRIPE_SUCCESS_URL/CANCEL_URL` apontam para `/dashboard?checkout=...`; o front redireciona `/dashboard` para `/videos` e volta ao ecrã de origem guardado em sessionStorage. Pode apontar-se diretamente para `/?checkout=success`.
3. O backend não tem endpoint para ler uma foto já enviada: "Refazer" reutiliza o `photoAssetId` sem pré-visualização.
