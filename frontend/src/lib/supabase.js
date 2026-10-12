// Supabase is used in the browser for AUTHENTICATION ONLY.
// All data goes through the backend API; the database denies direct access.
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !anon) throw new Error("VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set.");

export const supabase = createClient(url, anon, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});
