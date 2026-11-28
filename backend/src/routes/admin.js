// Admin panel API: dashboard, Requests (New / Modify) approve-reject,
// Resolution (search certificates, visibility ON / OFF), revocation.
import { Router } from "express";
import { db, must } from "../lib/supabase.js";
import { ah, notFound, conflict, badRequest } from "../lib/errors.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { adminWriteLimiter } from "../middleware/rateLimits.js";
import { approveSchema, rejectSchema, visibilitySchema, revokeSchema, applySchema, uuid } from "../lib/schemas.js";
import { issueCertificate } from "../services/issuance.js";
import { notify, audit } from "../services/activity.js";
import { readCertificate, revokeOnChain, versionHistory, chainInfo, listIssuers, addIssuerOnChain, removeIssuerOnChain, reconcileCertificate } from "../lib/chain.js";
import { getPdf } from "../lib/ipfs.js";
import { certLabel, parseCertNo, usernameFromEmail } from "../lib/format.js";
import { logger } from "../lib/logger.js";
import { AppError } from "../lib/errors.js";

export const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);

adminRouter.get("/me", (req, res) => {
  res.json({ email: req.profile.email, fullName: req.profile.full_name, username: usernameFromEmail(req.profile.email) });
});

// -------------------------------------------------------------- dashboard
adminRouter.get("/stats", ah(async (_req, res) => {
  const count = async (q) => (await q).count || 0;
  const head = { count: "exact", head: true };
  const [pendingNew, pendingModify, approved, rejected, valid, hidden, superseded, revoked, students, verifications] = await Promise.all([
    count(db.from("certificate_requests").select("id", head).eq("type", "NEW").eq("status", "PENDING")),
    count(db.from("certificate_requests").select("id", head).eq("type", "MODIFY").eq("status", "PENDING")),
    count(db.from("certificate_requests").select("id", head).eq("status", "APPROVED")),
    count(db.from("certificate_requests").select("id", head).eq("status", "REJECTED")),
    count(db.from("certificates").select("id", head).eq("status", "VALID")),
    count(db.from("certificates").select("id", head).eq("status", "VALID").eq("visible", false)),
    count(db.from("certificates").select("id", head).eq("status", "SUPERSEDED")),
    count(db.from("certificates").select("id", head).eq("status", "REVOKED")),
    count(db.from("profiles").select("id", head).eq("role", "student")),
    count(db.from("verification_logs").select("id", head)),
  ]);
  const recent = must(await db.from("certificate_requests")
    .select("id, type, status, created_at, profiles!certificate_requests_user_id_fkey(email)")
    .order("created_at", { ascending: false }).limit(8), "Loading recent requests");
  let chain = null;
  try { chain = await chainInfo(); } catch { chain = null; }
  res.json({
    requests: { pendingNew, pendingModify, approved, rejected },
    certificates: { valid, hidden, superseded, revoked },
    students, verifications, chain,
    recent: recent.map((r) => ({ id: r.id, type: r.type, status: r.status, createdAt: r.created_at, email: r.profiles?.email })),
  });
}));

// --------------------------------------------------------------- requests
const REQ_SELECT = "id, type, status, data, previous, fields, reason, admin_note, created_at, reviewed_at, certificate_id, user_id, " +
  "profiles!certificate_requests_user_id_fkey(email, full_name, student_id, department_code, major_type, major_area)";

adminRouter.get("/requests", ah(async (req, res) => {
  const type = req.query.type === "MODIFY" ? "MODIFY" : "NEW";
  const status = ["PENDING", "APPROVED", "REJECTED"].includes(req.query.status) ? req.query.status : "PENDING";
  const rows = must(await db.from("certificate_requests")
    .select("id, type, status, created_at, reviewed_at, fields, profiles!certificate_requests_user_id_fkey(email)")
    .eq("type", type).eq("status", status)
    .order("created_at", { ascending: status === "PENDING" }).limit(500), "Loading requests");
  res.json({ requests: rows.map((r) => ({ id: r.id, type: r.type, status: r.status, createdAt: r.created_at, reviewedAt: r.reviewed_at, fields: r.fields, email: r.profiles?.email })) });
}));

async function loadRequest(id) {
  if (!uuid.safeParse(id).success) throw notFound("Request not found.");
  const r = must(await db.from("certificate_requests").select(REQ_SELECT).eq("id", id).maybeSingle(), "Loading request");
  if (!r) throw notFound("Request not found.");
  return r;
}

adminRouter.get("/requests/:id", ah(async (req, res) => {
  const r = await loadRequest(req.params.id);
  res.json({ request: { ...r, email: r.profiles?.email, profile: r.profiles, profiles: undefined } });
}));

const processing = new Set();

adminRouter.post("/requests/:id/approve", adminWriteLimiter, validate(approveSchema), ah(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (r.status !== "PENDING") throw conflict(`This request was already ${r.status.toLowerCase()}.`);
  if (processing.has(r.id)) throw conflict("This request is already being processed.");
  processing.add(r.id);
  try {
    // Admin may correct values before approving
    const merged = { ...r.data, ...req.body.data };
    if (merged.major_type === "NON_MAJOR") merged.major_area = "";
    const final = applySchema.parse(merged);

    let previous = null;
    if (r.type === "MODIFY") {
      previous = must(await db.from("certificates").select("*").eq("cert_no", r.previous?.cert_no).maybeSingle(), "Loading certificate");
      if (!previous || previous.status !== "VALID") throw conflict("The certificate to correct is no longer valid.");
    } else {
      const existing = must(await db.from("certificates").select("cert_no").eq("user_id", r.user_id).eq("status", "VALID").limit(1), "Checking certificates");
      if (existing.length) throw conflict(`This student already has ${certLabel(existing[0].cert_no)}.`);
    }

    const cert = await issueCertificate({ data: final, userId: r.user_id, requestId: r.id, previous });

    must(await db.from("certificate_requests").update({
      status: "APPROVED", data: final, admin_note: req.body.note || null, certificate_id: cert.id,
      reviewed_by: req.profile.id, reviewed_at: new Date().toISOString(),
    }).eq("id", r.id), "Updating request");
    must(await db.from("profiles").update({
      full_name: final.full_name, student_id: final.student_id, department_code: final.department_code,
      major_type: final.major_type, major_area: final.major_type === "MAJOR" ? final.major_area : null,
    }).eq("id", r.user_id), "Updating profile");

    await notify(r.user_id,
      r.type === "NEW" ? "Certificate issued" : "Correction approved",
      r.type === "NEW"
        ? `Your certificate ${certLabel(cert.cert_no)} has been issued and registered on the blockchain.`
        : `Your corrected certificate ${certLabel(cert.cert_no)} has been issued. It replaces ${certLabel(previous.cert_no)}.`,
      "/dashboard/certificate");
    await audit(req, "REQUEST_APPROVED", "certificate_request", r.id, { cert_no: cert.cert_no, tx: cert.tx_hash });
    res.json({ ok: true, certificate: { certificateId: certLabel(cert.cert_no), txHash: cert.tx_hash, blockNumber: cert.block_number, ipfsCid: cert.ipfs_cid } });
  } finally {
    processing.delete(r.id);
  }
}));

adminRouter.post("/requests/:id/reject", adminWriteLimiter, validate(rejectSchema), ah(async (req, res) => {
  const r = await loadRequest(req.params.id);
  if (r.status !== "PENDING") throw conflict(`This request was already ${r.status.toLowerCase()}.`);
  must(await db.from("certificate_requests").update({
    status: "REJECTED", admin_note: req.body.note, reviewed_by: req.profile.id, reviewed_at: new Date().toISOString(),
  }).eq("id", r.id).eq("status", "PENDING"), "Rejecting request");
  await notify(r.user_id,
    r.type === "NEW" ? "Application rejected" : "Correction request rejected",
    `Reason: ${req.body.note}`, r.type === "NEW" ? "/dashboard/apply" : "/dashboard/issue");
  await audit(req, "REQUEST_REJECTED", "certificate_request", r.id, { note: req.body.note });
  res.json({ ok: true });
}));

// ------------------------------------------------- resolution / certificates
const CERT_LIST = "id, cert_no, full_name, student_id, department_code, status, visible, issued_at, profiles!certificates_user_id_fkey(email)";

adminRouter.get("/certificates", ah(async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 120);
  let rows = [];
  if (!q) {
    rows = must(await db.from("certificates").select(CERT_LIST).order("cert_no", { ascending: false }).limit(50), "Loading certificates");
  } else if (parseCertNo(q)) {
    rows = must(await db.from("certificates").select(CERT_LIST).eq("cert_no", parseCertNo(q)), "Searching certificates");
  } else {
    // e-mail (full or partial) or student ID
    const term = q.replace(/[%_,()*]/g, "");
    const users = must(await db.from("profiles").select("id").ilike("email", `%${term}%`).limit(50), "Searching users");
    const byUser = users.length
      ? must(await db.from("certificates").select(CERT_LIST).in("user_id", users.map((u) => u.id)).limit(100), "Searching certificates")
      : [];
    const byStudentId = must(await db.from("certificates").select(CERT_LIST).ilike("student_id", `%${term}%`).limit(100), "Searching certificates");
    const seen = new Map();
    for (const c of [...byUser, ...byStudentId]) seen.set(c.cert_no, c);
    rows = [...seen.values()].sort((x, y) => y.cert_no - x.cert_no);
  }
  res.json({
    certificates: rows.map((c) => ({
      certificateId: certLabel(c.cert_no), certNo: c.cert_no, email: c.profiles?.email, fullName: c.full_name,
      studentId: c.student_id, department: c.department_code, status: c.status, visible: c.visible, issuedAt: c.issued_at,
    })),
  });
}));

async function loadCert(param) {
  const no = parseCertNo(param);
  if (!no) throw badRequest("Invalid certificate ID.");
  const c = must(await db.from("certificates").select("*, profiles!certificates_user_id_fkey(email)").eq("cert_no", no).maybeSingle(), "Loading certificate");
  if (!c) throw notFound("Certificate not found.");
  return c;
}

adminRouter.get("/certificates/:id", ah(async (req, res) => {
  const c = await loadCert(req.params.id);
  let onchain = null, history = [];
  try {
    onchain = await readCertificate(c.cert_no);
    history = (await versionHistory(c.cert_no)).map((n) => certLabel(n));
    // Two-way self-healing: reconcile DB if blockchain status differs (e.g. REVOKED or SUPERSEDED)
    if (onchain && onchain.status !== c.status && onchain.status !== "NONE") {
      logger.info({ certNo: c.cert_no, from: c.status, to: onchain.status }, "Auto-reconciling certificate status from blockchain to database");
      const patch = { status: onchain.status };
      if (onchain.status === "REVOKED") {
        patch.revoked_at = onchain.revokedAt ? new Date(onchain.revokedAt * 1000).toISOString() : new Date().toISOString();
        if (onchain.revokeReason) patch.revoke_reason = onchain.revokeReason;
      }
      const { error: syncErr } = await db.from("certificates").update(patch).eq("id", c.id);
      if (!syncErr) {
        c.status = onchain.status;
        if (patch.revoked_at) c.revoked_at = patch.revoked_at;
        if (patch.revoke_reason) c.revoke_reason = patch.revoke_reason;
      }
    }
  } catch { /* chain unavailable — still show DB record */ }
  res.json({ certificate: { ...c, certificateId: certLabel(c.cert_no), email: c.profiles?.email, profiles: undefined }, onchain, history });
}));

adminRouter.patch("/certificates/:id/visibility", adminWriteLimiter, validate(visibilitySchema), ah(async (req, res) => {
  const c = await loadCert(req.params.id);
  must(await db.from("certificates").update({ visible: req.body.visible }).eq("id", c.id), "Updating visibility");
  await audit(req, req.body.visible ? "CERT_SHOWN" : "CERT_HIDDEN", "certificate", c.cert_no);
  if (req.body.visible && !c.visible) {
    await notify(c.user_id, "Certificate available", `Your certificate ${certLabel(c.cert_no)} is now available in your dashboard.`, "/dashboard/certificate");
  }
  res.json({ ok: true, visible: req.body.visible });
}));

adminRouter.post("/certificates/:id/revoke", adminWriteLimiter, validate(revokeSchema), ah(async (req, res) => {
  const c = await loadCert(req.params.id);

  // 1. Check current on-chain state first to handle idempotency / race conditions
  let onchain = null;
  try {
    onchain = await readCertificate(c.cert_no);
  } catch (err) {
    logger.warn({ err: err?.message, certNo: c.cert_no }, "Could not read on-chain certificate before revoking");
  }

  // If already revoked on chain, self-heal DB directly
  if (onchain?.status === "REVOKED") {
    const patch = {
      status: "REVOKED",
      revoked_at: onchain.revokedAt ? new Date(onchain.revokedAt * 1000).toISOString() : new Date().toISOString(),
      revoke_reason: onchain.revokeReason || req.body.reason,
    };
    must(await db.from("certificates").update(patch).eq("id", c.id), "Updating certificate");
    await audit(req, "CERT_REVOKED_RECONCILED", "certificate", c.cert_no, { reason: req.body.reason, note: "Already revoked on-chain; DB healed" });
    return res.json({ ok: true, txHash: null, reconciled: true });
  }

  if (c.status !== "VALID") throw conflict("Only valid certificates can be revoked.");

  // 2. Perform on-chain revoke
  const tx = await revokeOnChain(c.cert_no, req.body.reason);

  // 3. Update database with retry logic for atomicity guarantee
  const patch = {
    status: "REVOKED",
    revoked_at: new Date().toISOString(),
    revoke_reason: req.body.reason,
  };

  let dbSuccess = false;
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await db.from("certificates").update(patch).eq("id", c.id);
    if (!res.error) {
      dbSuccess = true;
      break;
    }
    lastErr = res.error;
    logger.warn({ attempt, err: res.error.message, certNo: c.cert_no }, "Database update retry after on-chain revoke");
    await new Promise((resolve) => setTimeout(resolve, attempt * 150));
  }

  if (!dbSuccess) {
    logger.fatal({ err: lastErr, certNo: c.cert_no, txHash: tx.txHash }, "On-chain revoke succeeded but database update failed after retries");
    throw new AppError(500, `Certificate was revoked on the blockchain (Tx: ${tx.txHash}) but database update failed. Status will auto-reconcile on next view.`);
  }

  await notify(c.user_id, "Certificate revoked", `Your certificate ${certLabel(c.cert_no)} was revoked. Reason: ${req.body.reason}`, "/dashboard/certificate");
  await audit(req, "CERT_REVOKED", "certificate", c.cert_no, { reason: req.body.reason, tx: tx.txHash });
  res.json({ ok: true, txHash: tx.txHash });
}));

adminRouter.post("/certificates/:id/reconcile", adminWriteLimiter, ah(async (req, res) => {
  const c = await loadCert(req.params.id);
  const result = await reconcileCertificate(c.cert_no);
  await audit(req, "CERT_RECONCILED", "certificate", c.cert_no, result);
  res.json({ ok: true, ...result });
}));

adminRouter.get("/certificates/:id/pdf", ah(async (req, res) => {
  const c = await loadCert(req.params.id);
  const bytes = await getPdf(c.ipfs_cid, c.file_hash);
  res.set({ "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${certLabel(c.cert_no)}.pdf"`, "Cache-Control": "private, no-store" });
  res.send(Buffer.from(bytes));
}));

// ----------------------------------------------------------------- issuers
adminRouter.get("/issuers", ah(async (_req, res) => {
  const data = await listIssuers();
  res.json(data);
}));

adminRouter.post("/issuers", adminWriteLimiter, ah(async (req, res) => {
  const address = String(req.body.address || "").trim();
  if (!address) throw badRequest("Ethereum wallet address is required.");
  const tx = await addIssuerOnChain(address);
  await audit(req, "ISSUER_ADDED", "blockchain", tx.address, { txHash: tx.txHash });
  res.json({ ok: true, ...tx });
}));

adminRouter.delete("/issuers/:address", adminWriteLimiter, ah(async (req, res) => {
  const address = String(req.params.address || "").trim();
  if (!address) throw badRequest("Ethereum wallet address is required.");
  const tx = await removeIssuerOnChain(address);
  await audit(req, "ISSUER_REMOVED", "blockchain", tx.address, { txHash: tx.txHash });
  res.json({ ok: true, ...tx });
}));

// ---------------------------------------------------------------- audit logs
adminRouter.get("/audit-logs", ah(async (req, res) => {
  const action = String(req.query.action || "").trim().slice(0, 64);
  const entity = String(req.query.entity || "").trim().slice(0, 64);
  const q = String(req.query.q || "").trim().slice(0, 120);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 100);
  const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

  let actorIds = null;
  const term = q.replace(/[%_,()*]/g, "");
  if (term) {
    const users = must(
      await db.from("profiles").select("id").or(`email.ilike.%${term}%,full_name.ilike.%${term}%`).limit(50),
      "Searching actors"
    );
    actorIds = users.map((u) => u.id);
  }

  let query = db
    .from("audit_logs")
    .select("id, actor_id, action, entity, entity_id, details, ip, created_at, profiles!audit_logs_actor_id_fkey(email, full_name, role)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (action && action !== "ALL") query = query.eq("action", action);
  if (entity && entity !== "ALL") query = query.eq("entity", entity);

  if (term) {
    const filters = [
      `action.ilike.%${term}%`,
      `entity.ilike.%${term}%`,
      `entity_id.ilike.%${term}%`,
      `ip.ilike.%${term}%`,
    ];
    if (actorIds && actorIds.length > 0) {
      filters.push(`actor_id.in.(${actorIds.join(",")})`);
    }
    query = query.or(filters.join(","));
  }

  const { data: rows, count, error } = await query.range(offset, offset + limit - 1);
  if (error) must({ error }, "Loading audit logs");

  res.json({
    logs: (rows || []).map((l) => ({
      id: l.id,
      action: l.action,
      entity: l.entity,
      entityId: l.entity_id,
      details: l.details || {},
      ip: l.ip,
      createdAt: l.created_at,
      actor: l.profiles
        ? { id: l.actor_id, email: l.profiles.email, fullName: l.profiles.full_name, role: l.profiles.role }
        : null,
    })),
    total: count || 0,
    limit,
    offset,
  });
}));
