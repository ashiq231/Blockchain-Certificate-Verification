// Creates (or promotes) an administrator account.
//   npm run create-admin -- admin@example.com "StrongPassword123!" "Full Name"
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const [email, password, fullName = "Administrator"] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: npm run create-admin -- <email> "<password>" ["Full Name"]');
  process.exit(1);
}
if (password.length < 12 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
  console.error("Use a strong password: at least 12 characters with upper-case, lower-case and a number.");
  process.exit(1);
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { data, error } = await db.auth.admin.createUser({
  email, password, email_confirm: true,
  app_metadata: { role: "admin" },
  user_metadata: { full_name: fullName },
});
let userId = data?.user?.id;
if (error) {
  if (!/already|registered|exists/i.test(error.message)) { console.error("Failed:", error.message); process.exit(1); }
  // Existing user: promote
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const u = list?.users?.find((x) => x.email?.toLowerCase() === email.toLowerCase());
  if (!u) { console.error("User exists but could not be found."); process.exit(1); }
  userId = u.id;
  await db.auth.admin.updateUserById(u.id, { app_metadata: { ...u.app_metadata, role: "admin" }, password });
}
const { error: pErr } = await db.from("profiles").upsert({ id: userId, email: email.toLowerCase(), full_name: fullName, role: "admin" });
if (pErr) { console.error("Profile update failed:", pErr.message); process.exit(1); }
console.log(`Administrator ready: ${email}. Sign in at <your-site>/superadmin`);
