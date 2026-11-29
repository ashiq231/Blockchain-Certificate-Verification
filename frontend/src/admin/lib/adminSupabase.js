import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Separate storage key: the admin session never mixes with a student session on the same browser.
export const adminSupabase = createClient(url || "", anon || "", {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "diu-certchain-admin", detectSessionInUrl: false },
});
