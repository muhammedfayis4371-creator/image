import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfigStatus } from "../env";

export function createClient() {
  const { url, anonKey, configured } = getSupabaseConfigStatus();
  if (!configured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
    );
  }
  return createBrowserClient(url, anonKey);
}
