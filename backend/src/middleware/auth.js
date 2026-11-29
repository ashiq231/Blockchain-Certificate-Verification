// Verifies the Supabase access token sent as "Authorization: Bearer <token>"
// and loads the user's profile. Roles come from the database, which only the
// backend can write (row level security denies browsers).
import crypto from "node:crypto";
import { db, must } from "../lib/supabase.js";
import { unauthorized, forbidden } from "../lib/errors.js";
import { emailDomainAllowed } from "../lib/format.js";
import { logger } from "../lib/logger.js";

const cache = new Map(); // tokenHash -> { user, exp }
const TTL = 60_000;

async function userFromToken(token) {
  const key = crypto.createHash("sha256").update(token).digest("hex");
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.user;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return null;
  if (cache.size > 5000) cache.clear();
  cache.set(key, { user: data.user, exp: Date.now() + TTL });
  return data.user;
}

export async function authenticate(req, _res, next) {
  try {
    const h = req.get("authorization") || "";
    const m = h.match(/^Bearer\s+([A-Za-z0-9._-]{20,4096})$/);
    if (!m) throw unauthorized();
    const user = await userFromToken(m[1]);
    if (!user) throw unauthorized("Your session has expired. Please sign in again.");
    let profile = must(await db.from("profiles").select("*").eq("id", user.id).maybeSingle(), "Loading profile");
    if (!profile) {
      const meta = user.user_metadata || {};
      const newProfile = {
        id: user.id,
        email: user.email.toLowerCase(),
        full_name: meta.full_name || user.email.split("@")[0],
        student_id: meta.student_id || meta.student_number || null,
        department_code: meta.department_code || null,
        major_type: meta.major_type === "MAJOR" ? "MAJOR" : "NON_MAJOR",
        major_area: meta.major_area || null,
        role: user.app_metadata?.role === "admin" ? "admin" : "student",
      };
      const { data: inserted, error: insertErr } = await db.from("profiles").upsert(newProfile).select().single();
      if (insertErr) {
        logger.error({ err: insertErr }, "Failed to auto-create profile");
        throw unauthorized("Account profile not found.");
      }
      profile = inserted;
    }
    req.user = user;
    req.profile = profile;
    next();
  } catch (e) {
    next(e);
  }
}

export function requireStudent(req, _res, next) {
  if (req.profile.role !== "student") return next(forbidden("This area is for students."));
  if (!emailDomainAllowed(req.profile.email)) return next(forbidden("Only university e-mail accounts can use the student portal."));
  if (!req.user.email_confirmed_at && !req.user.confirmed_at) return next(forbidden("Please confirm your e-mail address first."));
  next();
}

export function requireAdmin(req, _res, next) {
  // Both the profile role and the server-controlled app_metadata must say admin.
  if (req.profile.role !== "admin" || req.user.app_metadata?.role !== "admin") {
    return next(forbidden("Administrator access only."));
  }
  next();
}
