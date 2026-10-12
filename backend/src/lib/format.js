import { config } from "../config.js";

export const certLabel = (no) => `${config.CERT_PREFIX}-${String(no).padStart(6, "0")}`;

/** "DIU-000012", "diu-12", "12" → 12 */
export function parseCertNo(input) {
  const m = String(input ?? "").trim().match(new RegExp(`^(?:${config.CERT_PREFIX}-?)?0*(\\d{1,12})$`, "i"));
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export const verifyUrl = (no) => `${config.PUBLIC_SITE_URL.replace(/\/$/, "")}/verify/${certLabel(no)}`;

export const majorText = (type, area) => (type === "MAJOR" ? `Major${area ? ` in ${area}` : ""}` : "Non-Major");

/** Mask a student ID for public display: 221-15-1234 → 221-15-**34 */
export function maskStudentId(id) {
  const s = String(id || "");
  if (s.length <= 4) return s;
  return s.slice(0, -4) + "**" + s.slice(-2);
}

export const usernameFromEmail = (email) => String(email || "").split("@")[0];

export function emailDomainAllowed(email) {
  const d = String(email || "").toLowerCase().split("@")[1] || "";
  return config.ALLOWED_EMAIL_DOMAINS.map((x) => x.toLowerCase()).includes(d);
}
