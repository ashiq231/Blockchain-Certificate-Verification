// Decentralised storage (IPFS via Pinata) with a local disk cache.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "../config.js";
import { logger } from "./logger.js";
import { AppError } from "./errors.js";

const cacheDir = path.resolve(config.DATA_DIR, "files");
fs.mkdirSync(cacheDir, { recursive: true });

const safeName = (cid) => {
  if (!/^[A-Za-z0-9-]{10,120}$/.test(cid)) throw new AppError(400, "Invalid content identifier.");
  return path.join(cacheDir, `${cid}.pdf`);
};

export function sha256Hex(bytes) {
  return "0x" + crypto.createHash("sha256").update(bytes).digest("hex");
}

/** Upload a PDF and return its CID. */
export async function uploadPdf(bytes, fileName, keyvalues = {}) {
  let cid;
  if (config.IPFS_MODE === "local") {
    cid = "local-" + sha256Hex(bytes).slice(2);
  } else {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: "application/pdf" }), fileName);
    form.append("pinataMetadata", JSON.stringify({ name: fileName, keyvalues }));
    form.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));
    const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.PINATA_JWT}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.IpfsHash) {
      logger.error({ status: res.status, body }, "Pinata upload failed");
      throw new AppError(502, "Uploading the certificate to IPFS failed. Please try again.", "IPFS_FAILED");
    }
    cid = body.IpfsHash;
  }
  fs.writeFileSync(safeName(cid), bytes);
  return cid;
}

/** Return the PDF bytes for a CID: cache first, then the public gateways. */
export async function getPdf(cid, expectedHash) {
  const file = safeName(cid);
  if (fs.existsSync(file)) return fs.readFileSync(file);
  if (cid.startsWith("local-")) throw new AppError(404, "Certificate file not found in local storage.");
  for (const gw of config.IPFS_GATEWAYS) {
    try {
      const res = await fetch(gw + cid, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) continue;
      const bytes = Buffer.from(await res.arrayBuffer());
      if (expectedHash && sha256Hex(bytes).toLowerCase() !== expectedHash.toLowerCase()) {
        logger.warn({ cid, gw }, "Gateway returned content with a different hash — ignored");
        continue;
      }
      fs.writeFileSync(file, bytes);
      return bytes;
    } catch (e) {
      logger.warn({ cid, gw, err: e.message }, "IPFS gateway failed");
    }
  }
  throw new AppError(502, "The certificate file could not be retrieved from IPFS.", "IPFS_UNAVAILABLE");
}
