import { getServerEnvFlags } from "@/lib/serverEnv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getServerEnvFlags(), {
    headers: { "Cache-Control": "no-store" },
  });
}
