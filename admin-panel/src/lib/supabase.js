import { createClient } from "@supabase/supabase-js";

// Separate storage key: the admin session never mixes with a student session on the same browser.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "diu-certchain-admin", detectSessionInUrl: false },
});
