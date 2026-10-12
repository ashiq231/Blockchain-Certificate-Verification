// Service-role Supabase client. This key bypasses Row Level Security, so it
// exists ONLY in the backend container and is never sent to a browser.
import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";
import { AppError } from "./errors.js";

export const db = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { headers: { "x-client-info": "diu-certchain-backend" } },
});

/** Throw on Supabase errors, return data otherwise. */
export function must({ data, error }, what = "Database operation") {
  if (error) {
    const e = new AppError(500, `${what} failed.`, "DB_ERROR");
    e.cause = error;
    throw e;
  }
  return data;
}
