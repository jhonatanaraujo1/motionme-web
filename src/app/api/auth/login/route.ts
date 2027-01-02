import { tokenRoute } from "@/lib/server/token-route";

export const dynamic = "force-dynamic";

export const POST = (req: Request) => tokenRoute(req, "/auth/login");
