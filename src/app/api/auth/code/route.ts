import { tokenRoute } from "@/lib/server/token-route";

export const dynamic = "force-dynamic";

/** Entrar ou criar conta com o código que foi por email. Pedir o código passa pelo proxy normal (não devolve tokens). */
export const POST = (req: Request) => tokenRoute(req, "/auth/code/login");
