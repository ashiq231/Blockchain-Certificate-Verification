export const PREFIX = "DIU";

export const certLabel = (n) => `${PREFIX}-${String(n).padStart(6, "0")}`;

export function parseCertId(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  const m = raw.match(/^(?:diu-?)?0*(\d{1,12})$/i);
  return m ? certLabel(Number(m[1])) : raw;
}

export function fmtDate(v, time = false) {
  if (!v) return "—";
  const d = new Date(v);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

export const majorText = (type, area) => (type === "MAJOR" ? `Major${area ? ` in ${area}` : ""}` : type === "NON_MAJOR" ? "Non-Major" : "—");

export const usernameOf = (email) => String(email || "").split("@")[0];

export async function sha256File(file) {
  const buf = await file.arrayBuffer();
  const d = await crypto.subtle.digest("SHA-256", buf);
  return "0x" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Client-side checks mirror the backend rules (the backend re-validates everything).
export const rules = {
  fullName: (v) => (/^[A-Za-z][A-Za-z .'-]*[A-Za-z.]$/.test(v.trim()) && v.trim().length >= 3 ? "" : "Use English letters as on your university records."),
  studentId: (v) => (/^(\d{3}-\d{2}-\d{3,5}|\d{16})$/.test(v.trim()) ? "" : "Student ID must look like 221-15-1234."),
  cgpa: (v) => {
    const n = Number(v);
    if (v === "" || Number.isNaN(n)) return "Enter your CGPA, for example 3.75.";
    if (n < 2 || n > 4) return "CGPA must be between 2.00 and 4.00.";
    if (!/^\d(\.\d{1,2})?$/.test(String(v).trim())) return "Use at most two decimal places.";
    return "";
  },
  password: (v) => (v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v) ? "" : "At least 8 characters with letters and a number."),
};
