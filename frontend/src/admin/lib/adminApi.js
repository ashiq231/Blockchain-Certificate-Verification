import { adminSupabase } from "./adminSupabase.js";

const BASE = import.meta.env.VITE_API_URL || "/api";

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function authHeader() {
  const { data } = await adminSupabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

/** JSON API call for admin routes. Throws ApiError on failure. */
export async function api(path, { method = "GET", body, auth = true } = {}) {
  const headers = { Accept: "application/json", ...(auth ? await authHeader() : {}) };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("Cannot reach the server. Check your internet connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error?.message || `Request failed (${res.status}).`, res.status, data?.error?.details);
  return data;
}

/** Fetch a PDF (with admin auth) and return an object URL. */
export async function pdfUrl(path, { auth = true } = {}) {
  const res = await fetch(BASE + path, { headers: auth ? await authHeader() : {} });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(data?.error?.message || "Could not load the certificate file.", res.status);
  }
  return URL.createObjectURL(await res.blob());
}

export function saveFile(objectUrl, fileName) {
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
