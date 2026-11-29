// Certificate issuance pipeline, run when an admin approves a request:
//   PDF from template → SHA-256 → IPFS (Pinata) → smart contract → database
import { db, must } from "../lib/supabase.js";
import { logger } from "../lib/logger.js";
import { config } from "../config.js";
import { AppError } from "../lib/errors.js";
import { renderCertificatePdf } from "../lib/pdf.js";
import { sha256Hex, uploadPdf } from "../lib/ipfs.js";
import { writeLock, nextCertificateNo, issueOnChain, readCertificate } from "../lib/chain.js";
import { certLabel } from "../lib/format.js";
import { getDepartment } from "./departments.js";

/**
 * @param {object} p
 * @param {object} p.data        final values: full_name, student_id, department_code, major_type, major_area, cgpa
 * @param {string} p.userId
 * @param {string} p.requestId
 * @param {object|null} p.previous  certificate row being replaced (MODIFY)
 */
export async function issueCertificate({ data, userId, requestId, previous = null }) {
  const dept = await getDepartment(data.department_code);
  if (previous) {
    const onchain = await readCertificate(previous.cert_no);
    if (!onchain || onchain.status !== "VALID") {
      throw new AppError(409, `${certLabel(previous.cert_no)} is not valid on the blockchain and cannot be replaced.`);
    }
  }

  const result = await writeLock.run(async () => {
    const certNo = await nextCertificateNo();
    const issuedAt = new Date();
    const pdf = await renderCertificatePdf({
      certNo,
      fullName: data.full_name,
      studentId: data.student_id,
      degree: dept.degree,
      departmentName: dept.name,
      faculty: dept.faculty,
      majorType: data.major_type,
      majorArea: data.major_type === "MAJOR" ? data.major_area : "",
      cgpa: data.cgpa,
      issuedAt,
      previousCertNo: previous?.cert_no || null,
    });
    const fileHash = sha256Hex(pdf);
    const cid = await uploadPdf(pdf, `${certLabel(certNo)}.pdf`, { certificate: certLabel(certNo), sha256: fileHash });
    const tx = await issueOnChain({ studentName: data.full_name, ipfsCID: cid, fileHash, previous: previous?.cert_no || 0 });
    if (tx.certNo !== certNo) {
      throw new AppError(409, "Another certificate was issued at the same time. Please approve again.");
    }
    return { certNo, cid, fileHash, size: pdf.length, tx, issuedAt };
  });

  const row = {
    cert_no: result.certNo,
    user_id: userId,
    request_id: requestId,
    full_name: data.full_name,
    student_id: data.student_id,
    department_code: dept.code,
    department_name: dept.name,
    faculty: dept.faculty,
    degree: dept.degree,
    major_type: data.major_type,
    major_area: data.major_type === "MAJOR" ? data.major_area : null,
    cgpa: data.cgpa,
    ipfs_cid: result.cid,
    file_hash: result.fileHash,
    file_size: result.size,
    tx_hash: result.tx.txHash,
    block_number: result.tx.blockNumber,
    gas_used: result.tx.gasUsed,
    chain_id: config.CHAIN_ID,
    status: "VALID",
    previous_cert_no: previous?.cert_no || null,
    visible: previous ? previous.visible : true,
    issued_at: new Date(result.tx.timestamp * 1000 || result.issuedAt).toISOString(),
  };
  const { data: inserted, error } = await db.from("certificates").insert(row).select().single();
  if (error) {
    // The blockchain record exists; keep enough detail in the logs to repair the database.
    logger.fatal({ err: error, row }, "Certificate registered on-chain but database insert failed");
    throw new AppError(500, `Certificate ${certLabel(result.certNo)} was registered on the blockchain but could not be saved. Contact the system administrator.`);
  }
  if (previous) {
    must(await db.from("certificates").update({ status: "SUPERSEDED", next_cert_no: result.certNo }).eq("id", previous.id), "Updating previous version");
  }
  return inserted;
}
