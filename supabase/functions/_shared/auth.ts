import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export async function verifiedUser(req: Request) {
  const token = /^Bearer (\S+)$/i.exec(req.headers.get("Authorization") || "")?.[1];
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  } });
}
