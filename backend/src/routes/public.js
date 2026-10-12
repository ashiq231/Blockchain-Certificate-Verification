// Public endpoints: departments list and certificate verification.
import crypto from "node:crypto";
import { Router } from "express";
import { db, must } from "../lib/supabase.js";
import { ah, notFound, badRequest } from "../lib/errors.js";
import { readCertificate, versionHistory, findByHash, chainInfo } from "../lib/chain.js";
import { getPdf } from "../lib/ipfs.js";
import { certLabel, parseCertNo, maskStudentId, majorText } from "../lib/format.js";
import { listDepartments } from "../services/departments.js";
import { verifyLimiter } from "../middleware/rateLimits.js";
import { validate } from "../middleware/validate.js";
import { hashSchema } from "../lib/schemas.js";
import { config } from "../config.js";

export const publicRouter = Router();

publicRouter.get("/departments", ah(async (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json({ departments: await listDepartments(), allowedDomains: config.ALLOWED_EMAIL_DOMAINS });
}));

publicRouter.get("/chain", ah(async (_req, res) => {
  res.json(await chainInfo());
}));

const ipHash = (ip) => crypto.createHash("sha256").update(String(ip) + config.SUPABASE_URL).digest("hex").slice(0, 24);

async function logVerification(req, certNo, method, result) {
  await db.from("verification_logs").insert({ cert_no: certNo || null, method, result, ip_hash: ipHash(req.ip) });
}

/** Build the public verification result for a certificate number. */
async function buildResult(certNo) {
  const onchain = await readCertificate(certNo);
  if (!onchain) return { found: false, certificateId: certLabel(certNo) };

  const row = must(await db.from("certificates").select("*").eq("cert_no", certNo).maybeSingle(), "Loading certificate");
  const ids = await versionHistory(certNo);
  const versions = [];
  for (const id of ids) {
    const v = id === certNo ? onchain : await readCertificate(id);
    versions.push({ certificateId: certLabel(id), certNo: id, status: v.status, issuedAt: new Date(v.issueDate * 1000).toISOString(), current: id === certNo });
  }
  const latest = versions[versions.length - 1];
  const visible = row ? row.visible : false;

  return {
    found: true,
    certificateId: certLabel(certNo),
    certNo,
    status: onchain.status, // authoritative: from the blockchain
    issuedAt: new Date(onchain.issueDate * 1000).toISOString(),
    revokedAt: onchain.revokedAt ? new Date(onchain.revokedAt * 1000).toISOString() : null,
    revokeReason: onchain.revokeReason || null,
    latestVersion: latest && latest.certNo !== certNo ? latest : null,
    versions,
    published: visible,
    holder: visible && row ? {
      fullName: row.full_name,
      studentId: maskStudentId(row.student_id),
      degree: row.degree,
      department: row.department_name,
      faculty: row.faculty,
      major: majorText(row.major_type, row.major_area),
      cgpa: Number(row.cgpa).toFixed(2),
    } : null,
    blockchain: {
      studentName: visible ? onchain.studentName : null,
      fileHash: onchain.fileHash,
      ipfsCid: onchain.ipfsCID,
      issuer: onchain.issuer,
      txHash: row?.tx_hash || null,
      blockNumber: row?.block_number || null,
      network: config.CHAIN_NAME,
      chainId: config.CHAIN_ID,
      explorer: config.EXPLORER_URL || null,
    },
    university: config.UNIVERSITY_NAME,
  };
}

publicRouter.get("/verify/:id", verifyLimiter, ah(async (req, res) => {
  const param = String(req.params.id || "").trim();
  let certNo = parseCertNo(param);

  if (!certNo) {
    // FR-11: Support viewing certificate by Student ID or Email
    const byStudent = await db
      .from("certificates")
      .select("cert_no")
      .ilike("student_id", param)
      .order("cert_no", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (byStudent?.data?.cert_no) {
      certNo = byStudent.data.cert_no;
    } else {
      const byEmail = await db
        .from("profiles")
        .select("id")
        .ilike("email", param)
        .maybeSingle();

      if (byEmail?.data?.id) {
        const byUser = await db
          .from("certificates")
          .select("cert_no")
          .eq("user_id", byEmail.data.id)
          .order("cert_no", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (byUser?.data?.cert_no) {
          certNo = byUser.data.cert_no;
        }
      }
    }
  }

  if (!certNo) {
    await logVerification(req, null, "ID", "NOT_FOUND");
    res.set("Cache-Control", "no-store");
    return res.json({ found: false, certificateId: param });
  }

  const method = req.query.src === "qr" ? "QR" : "ID";
  const result = await buildResult(certNo);
  await logVerification(req, certNo, method, result.found ? result.status : "NOT_FOUND");
  res.set("Cache-Control", "no-store");
  res.json(result);
}));

// Verify by file: the browser computes the SHA-256 of the PDF and sends only the hash.
publicRouter.post("/verify-hash", verifyLimiter, validate(hashSchema), ah(async (req, res) => {
  const certNo = await findByHash(req.body.hash.toLowerCase());
  if (!certNo) {
    await logVerification(req, null, "FILE", "NOT_FOUND");
    return res.json({ found: false, hash: req.body.hash });
  }
  const result = await buildResult(certNo);
  await logVerification(req, certNo, "FILE", result.status);
  res.json({ ...result, fileMatched: true });
}));

publicRouter.get("/verify/:id/pdf", verifyLimiter, ah(async (req, res) => {
  const certNo = parseCertNo(req.params.id);
  if (!certNo) throw badRequest("Invalid certificate ID.");
  const row = must(await db.from("certificates").select("cert_no, ipfs_cid, file_hash, visible").eq("cert_no", certNo).maybeSingle(), "Loading certificate");
  if (!row || !row.visible) throw notFound("This certificate is not published.");
  const bytes = await getPdf(row.ipfs_cid, row.file_hash);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${certLabel(certNo)}.pdf"`,
    "Cache-Control": "private, max-age=300",
  });
  res.send(Buffer.from(bytes));
}));
