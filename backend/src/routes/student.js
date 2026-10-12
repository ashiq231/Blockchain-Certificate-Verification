// Student portal API: profile, Apply (NEW request), Issue / Report (MODIFY
// request), Certificate (view + PDF download) and Notifications.
import { Router } from "express";
import { db, must } from "../lib/supabase.js";
import { ah, conflict, notFound, badRequest, forbidden } from "../lib/errors.js";
import { authenticate, requireStudent } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { submitLimiter } from "../middleware/rateLimits.js";
import { applySchema, modifySchema, profileSchema } from "../lib/schemas.js";
import { getDepartment } from "../services/departments.js";
import { notify, audit } from "../services/activity.js";
import { getPdf } from "../lib/ipfs.js";
import { certLabel, usernameFromEmail, majorText } from "../lib/format.js";

export const studentRouter = Router();
studentRouter.use(authenticate, requireStudent);

const CERT_FIELDS = ["full_name", "department_code", "major_type", "major_area", "cgpa"];

async function currentCertificate(userId) {
  return must(
    await db.from("certificates").select("*").eq("user_id", userId).eq("status", "VALID").order("cert_no", { ascending: false }).limit(1).maybeSingle(),
    "Loading certificate",
  );
}

function publicCert(c) {
  return {
    certificateId: certLabel(c.cert_no),
    certNo: c.cert_no,
    fullName: c.full_name,
    studentId: c.student_id,
    degree: c.degree,
    department: c.department_name,
    departmentCode: c.department_code,
    faculty: c.faculty,
    majorType: c.major_type,
    majorArea: c.major_area,
    major: majorText(c.major_type, c.major_area),
    cgpa: Number(c.cgpa).toFixed(2),
    status: c.status,
    issuedAt: c.issued_at,
    previousCertificateId: c.previous_cert_no ? certLabel(c.previous_cert_no) : null,
    txHash: c.tx_hash,
    blockNumber: c.block_number,
    ipfsCid: c.ipfs_cid,
    fileHash: c.file_hash,
  };
}

// ----------------------------------------------------------------- profile
studentRouter.get("/me", ah(async (req, res) => {
  const p = req.profile;
  const [cert, pending, unread] = await Promise.all([
    currentCertificate(p.id),
    db.from("certificate_requests").select("id, type, status, created_at").eq("user_id", p.id).eq("status", "PENDING"),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", p.id).eq("is_read", false),
  ]);
  res.json({
    profile: {
      email: p.email,
      username: usernameFromEmail(p.email),
      fullName: p.full_name,
      studentId: p.student_id,
      departmentCode: p.department_code,
      majorType: p.major_type,
      majorArea: p.major_area,
      createdAt: p.created_at,
    },
    certificate: cert ? { certificateId: certLabel(cert.cert_no), status: cert.status, visible: cert.visible } : null,
    pendingRequests: must(pending, "Loading requests"),
    unreadNotifications: unread.count || 0,
  });
}));

studentRouter.put("/me", submitLimiter, validate(profileSchema), ah(async (req, res) => {
  if (await currentCertificate(req.profile.id)) {
    throw conflict("Your certificate has already been issued. Use “Issue / Report” to request a correction.");
  }
  await getDepartment(req.body.department_code);
  const { error } = await db.from("profiles").update({
    full_name: req.body.full_name,
    student_id: req.body.student_id,
    department_code: req.body.department_code,
    major_type: req.body.major_type,
    major_area: req.body.major_type === "MAJOR" ? req.body.major_area : null,
  }).eq("id", req.profile.id);
  if (error?.code === "23505") throw conflict("This student ID is already registered to another account.");
  if (error) must({ error }, "Updating profile");
  res.json({ ok: true });
}));

// ------------------------------------------------------- requests: Apply
studentRouter.post("/requests/new", submitLimiter, validate(applySchema), ah(async (req, res) => {
  const p = req.profile;
  const d = req.body;
  await getDepartment(d.department_code);
  if (await currentCertificate(p.id)) throw conflict("You already have a certificate. Use “Issue / Report” to request a correction.");

  const taken = must(await db.from("certificates").select("id").ilike("student_id", d.student_id).neq("user_id", p.id).limit(1), "Checking student ID");
  if (taken.length) throw conflict("A certificate for this student ID belongs to another account. Contact the registrar office.");

  const data = { ...d, major_area: d.major_type === "MAJOR" ? d.major_area : "" };
  const { data: row, error } = await db.from("certificate_requests")
    .insert({ user_id: p.id, type: "NEW", data }).select("id, type, status, created_at").single();
  if (error?.code === "23505") throw conflict("You already have a pending application.");
  if (error) must({ error }, "Saving application");

  await notify(p.id, "Application received", "Your certificate application was submitted and is waiting for review by the registrar office.", "/dashboard/certificate");
  await audit(req, "REQUEST_NEW", "certificate_request", row.id);
  res.status(201).json({ request: row });
}));

// ------------------------------------------- requests: Issue / Report (modify)
studentRouter.post("/requests/modify", submitLimiter, validate(modifySchema), ah(async (req, res) => {
  const p = req.profile;
  const cert = await currentCertificate(p.id);
  if (!cert) throw badRequest("You do not have an issued certificate to correct yet.");

  const prev = {
    full_name: cert.full_name,
    department_code: cert.department_code,
    major_type: cert.major_type,
    major_area: cert.major_area || "",
    cgpa: Number(cert.cgpa),
  };
  const ch = { ...req.body.changes };
  if (ch.major_type === "NON_MAJOR") ch.major_area = "";
  if (ch.department_code) await getDepartment(ch.department_code);
  const next = { ...prev, ...ch };
  if (next.major_type === "MAJOR" && !next.major_area) throw badRequest("Enter the correct major area.");

  const fields = CERT_FIELDS.filter((f) => String(next[f] ?? "") !== String(prev[f] ?? ""));
  if (!fields.length) throw badRequest("The new values are the same as on your certificate.");

  const { data: row, error } = await db.from("certificate_requests").insert({
    user_id: p.id,
    type: "MODIFY",
    data: { ...next, student_id: cert.student_id },
    previous: { ...prev, student_id: cert.student_id, cert_no: cert.cert_no },
    fields,
    reason: req.body.reason,
  }).select("id, type, status, created_at, fields").single();
  if (error?.code === "23505") throw conflict("You already have a pending correction request.");
  if (error) must({ error }, "Saving correction request");

  await notify(p.id, "Correction request received", `Your request to correct ${fields.map(label).join(", ")} on ${certLabel(cert.cert_no)} is waiting for review.`, "/dashboard/issue");
  await audit(req, "REQUEST_MODIFY", "certificate_request", row.id, { fields });
  res.status(201).json({ request: row });
}));

function label(f) {
  return { full_name: "name", department_code: "department", major_type: "major / non-major", major_area: "major area", cgpa: "CGPA" }[f] || f;
}

studentRouter.get("/requests", ah(async (req, res) => {
  const rows = must(await db.from("certificate_requests")
    .select("id, type, status, data, previous, fields, reason, admin_note, created_at, reviewed_at")
    .eq("user_id", req.profile.id).order("created_at", { ascending: false }).limit(50), "Loading requests");
  res.json({ requests: rows });
}));

// ------------------------------------------------------------ certificate
studentRouter.get("/certificate", ah(async (req, res) => {
  const cert = await currentCertificate(req.profile.id);
  if (!cert) {
    const pending = must(await db.from("certificate_requests").select("id, created_at").eq("user_id", req.profile.id).eq("type", "NEW").eq("status", "PENDING").maybeSingle(), "Loading");
    return res.json({ certificate: null, pendingApplication: !!pending });
  }
  if (!cert.visible) return res.json({ certificate: null, hidden: true });
  res.json({ certificate: publicCert(cert) });
}));

studentRouter.get("/certificate/pdf", ah(async (req, res) => {
  const cert = await currentCertificate(req.profile.id);
  if (!cert) throw notFound("No certificate has been issued yet.");
  if (!cert.visible) throw forbidden("Your certificate is not available right now. Please contact the registrar office.");
  const bytes = await getPdf(cert.ipfs_cid, cert.file_hash);
  const download = req.query.download === "1";
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${certLabel(cert.cert_no)}.pdf"`,
    "Cache-Control": "private, no-store",
  });
  res.send(Buffer.from(bytes));
}));

// ---------------------------------------------------------- notifications
studentRouter.get("/notifications", ah(async (req, res) => {
  const rows = must(await db.from("notifications").select("id, title, message, link, is_read, created_at")
    .eq("user_id", req.profile.id).order("created_at", { ascending: false }).limit(100), "Loading notifications");
  res.json({ notifications: rows });
}));

studentRouter.post("/notifications/read", ah(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => Number.isInteger(x)).slice(0, 200) : null;
  let q = db.from("notifications").update({ is_read: true }).eq("user_id", req.profile.id);
  if (ids) q = q.in("id", ids);
  must(await q, "Updating notifications");
  res.json({ ok: true });
}));
