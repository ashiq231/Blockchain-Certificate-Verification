// Blockchain layer: the backend's issuer wallet signs all write transactions.
import fs from "node:fs";
import path from "node:path";
import { ethers } from "ethers";
import { config, isProd } from "../config.js";
import { logger } from "./logger.js";
import { Mutex } from "./mutex.js";
import { AppError } from "./errors.js";

const artifact = JSON.parse(fs.readFileSync(new URL("../blockchain/CertificateVerification.json", import.meta.url)));
export const STATUS = ["NONE", "VALID", "REVOKED", "SUPERSEDED"];

const provider = new ethers.JsonRpcProvider(config.CHAIN_RPC_URL, config.CHAIN_ID, { staticNetwork: true });
const wallet = new ethers.Wallet(config.ISSUER_PRIVATE_KEY, provider);
const addressFile = path.resolve(config.DATA_DIR, `contract-${config.CHAIN_ID}.json`);
export const writeLock = new Mutex();

let contractPromise;

async function resolveAddress() {
  const candidates = [];
  if (config.CONTRACT_ADDRESS) candidates.push(config.CONTRACT_ADDRESS);
  if (fs.existsSync(addressFile)) candidates.push(JSON.parse(fs.readFileSync(addressFile, "utf8")).address);
  for (const addr of candidates) {
    if (ethers.isAddress(addr) && (await provider.getCode(addr)) !== "0x") return addr;
  }
  if (!config.CHAIN_AUTO_DEPLOY) {
    throw new Error("No contract found at CONTRACT_ADDRESS and CHAIN_AUTO_DEPLOY is false.");
  }
  logger.warn("No deployed contract found — deploying CertificateVerification…");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const c = await factory.deploy();
  await c.waitForDeployment();
  const address = await c.getAddress();
  fs.mkdirSync(path.dirname(addressFile), { recursive: true });
  fs.writeFileSync(addressFile, JSON.stringify({ address, chainId: config.CHAIN_ID, deployedAt: new Date().toISOString() }, null, 2));
  logger.info({ address }, "Contract deployed");
  return address;
}

async function syncCertificatesIfLocal(contractInstance) {
  // Only run on local/dev chains. On production use a fixed CONTRACT_ADDRESS
  // and CHAIN_AUTO_DEPLOY=false — syncing against a real network wastes gas
  // and could cause irreversible on-chain side-effects.
  if (!config.CHAIN_AUTO_DEPLOY || isProd) return;
  try {
    const { db } = await import("./supabase.js");
    const { data: certs } = await db.from("certificates").select("*").order("cert_no", { ascending: true });
    if (!certs || certs.length === 0) return;
    for (const cert of certs) {
      const curCount = Number(await contractInstance.certificateCount());
      if (cert.cert_no > curCount) {
        logger.info({ certNo: cert.cert_no, student: cert.full_name }, "Auto-syncing database certificate to local blockchain…");
        const prev = cert.previous_cert_no ? BigInt(cert.previous_cert_no) : 0n;
        const issueNonce = await wallet.getNonce("latest");
        const tx = await contractInstance.issueCertificate(cert.full_name, cert.ipfs_cid, cert.file_hash, prev, { nonce: issueNonce });
        const receipt = await tx.wait();
        await db.from("certificates").update({ tx_hash: receipt.hash, block_number: receipt.blockNumber }).eq("id", cert.id);

        // If this certificate was REVOKED in the database, revoke it on-chain too
        // so a local chain reset does not silently restore revoked certs to VALID.
        if (cert.status === "REVOKED") {
          const reason = cert.revoke_reason || "Revoked (restored from database)";
          logger.info({ certNo: cert.cert_no }, "Auto-revoking certificate on local blockchain to match database REVOKED status…");
          const revNonce = await wallet.getNonce("latest");
          const revTx = await contractInstance.revokeCertificate(BigInt(cert.cert_no), reason, { nonce: revNonce });
          await revTx.wait();
        }
      }
    }
  } catch (err) {
    logger.warn({ err: err?.message || err }, "Auto-sync to blockchain skipped");
  }
}

export function getContract() {
  if (!contractPromise) {
    contractPromise = (async () => {
      const address = await resolveAddress();
      const c = new ethers.Contract(address, artifact.abi, wallet);
      if (!(await c.authorizedIssuers(wallet.address))) {
        throw new Error(`Backend wallet ${wallet.address} is not an authorised issuer on contract ${address}.`);
      }
      logger.info({ address, issuer: wallet.address, chainId: config.CHAIN_ID }, "Blockchain ready");
      await syncCertificatesIfLocal(c);
      return c;
    })().catch((e) => {
      contractPromise = undefined; // retry on next call
      throw e;
    });
  }
  return contractPromise;
}

async function contract() {
  try {
    return await getContract();
  } catch (e) {
    logger.error({ err: e }, "Blockchain unavailable");
    throw new AppError(503, "The blockchain network is not reachable right now. Please try again later.", "CHAIN_UNAVAILABLE");
  }
}

function normalize(c) {
  return {
    certNo: Number(c.id),
    studentName: c.studentName,
    ipfsCID: c.ipfsCID,
    fileHash: c.fileHash,
    issuer: c.issuer,
    issueDate: Number(c.issueDate),
    status: STATUS[Number(c.status)] || "NONE",
    previousVersion: Number(c.previousVersion),
    nextVersion: Number(c.nextVersion),
    revokedAt: Number(c.revokedAt),
    revokeReason: c.revokeReason,
  };
}

export async function readCertificate(no) {
  const instance = await contract();
  // NOTE: syncCertificatesIfLocal is intentionally NOT called here.
  // Triggering a full DB→chain sync from a read path would allow any
  // unauthenticated caller to cause a DoS by requesting a large
  // non-existent certificate ID (e.g. /verify/DIU-9999999).
  // Sync runs exactly once at startup inside getContract().
  const c = normalize(await instance.verifyCertificate(BigInt(no)));
  return c.status === "NONE" ? null : c;
}
export async function versionHistory(no) {
  return (await (await contract()).getVersionHistory(BigInt(no))).map(Number);
}
export async function findByHash(hash) {
  return Number(await (await contract()).getCertificateIdByHash(hash));
}
export async function nextCertificateNo() {
  return Number(await (await contract()).certificateCount()) + 1;
}

function eventArgs(c, receipt, name) {
  for (const log of receipt.logs) {
    try {
      const p = c.interface.parseLog(log);
      if (p?.name === name) return p.args;
    } catch { /* other contract */ }
  }
  return null;
}

/** Must be called inside writeLock.run(). */
export async function issueOnChain({ studentName, ipfsCID, fileHash, previous = 0 }) {
  const c = await contract();
  const tx = await c.issueCertificate(studentName, ipfsCID, fileHash, BigInt(previous));
  const receipt = await tx.wait();
  const ev = eventArgs(c, receipt, "CertificateIssued");
  if (!ev) throw new Error("CertificateIssued event missing from receipt");
  return {
    certNo: Number(ev.certificateId),
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: Number(receipt.gasUsed),
    timestamp: Number(ev.timestamp),
  };
}

export async function revokeOnChain(no, reason) {
  return writeLock.run(async () => {
    const c = await contract();
    try {
      const existing = await readCertificate(no);
      if (existing && existing.status === "REVOKED") {
        logger.warn({ certNo: no }, "Certificate is already revoked on-chain; skipping redundant transaction");
        return { txHash: null, blockNumber: null, gasUsed: 0, alreadyRevoked: true };
      }
    } catch { /* proceed to attempt transaction */ }

    const nonce = await wallet.getNonce("latest");
    const tx = await c.revokeCertificate(BigInt(no), reason, { nonce });
    const receipt = await tx.wait();
    return { txHash: receipt.hash, blockNumber: receipt.blockNumber, gasUsed: Number(receipt.gasUsed), alreadyRevoked: false };
  });
}

export async function reconcileCertificate(no) {
  const onchain = await readCertificate(no);
  if (!onchain) {
    return { reconciled: false, reason: "Certificate does not exist on blockchain" };
  }

  const { db } = await import("./supabase.js");
  const { data: cert } = await db.from("certificates").select("*").eq("cert_no", no).maybeSingle();
  if (!cert) {
    return { reconciled: false, reason: "Certificate does not exist in database" };
  }

  if (cert.status === onchain.status) {
    return { reconciled: false, status: cert.status };
  }

  const patch = { status: onchain.status };
  if (onchain.status === "REVOKED") {
    patch.revoked_at = onchain.revokedAt ? new Date(onchain.revokedAt * 1000).toISOString() : new Date().toISOString();
    if (onchain.revokeReason) patch.revoke_reason = onchain.revokeReason;
  }

  const { error } = await db.from("certificates").update(patch).eq("id", cert.id);
  if (error) {
    logger.error({ err: error, certNo: no }, "Failed to update DB during certificate reconciliation");
    throw new AppError(500, `Failed to update DB: ${error.message}`);
  }

  logger.info({ certNo: no, from: cert.status, to: onchain.status }, "Successfully reconciled certificate status from blockchain");
  return { reconciled: true, oldStatus: cert.status, newStatus: onchain.status, txHash: cert.tx_hash };
}

export async function listIssuers() {
  const c = await contract();
  const owner = await c.owner();

  const candidateAddresses = new Set([owner.toLowerCase(), wallet.address.toLowerCase()]);
  try {
    const addEvents = await c.queryFilter(c.filters.IssuerAdded(), 0, "latest");
    for (const e of addEvents) {
      if (e.args && e.args[0]) {
        candidateAddresses.add(String(e.args[0]).toLowerCase());
      }
    }
  } catch (err) {
    logger.warn({ err: err?.message || err }, "Could not query IssuerAdded events");
  }

  const issuers = [];
  for (const addr of candidateAddresses) {
    try {
      const isAuth = await c.authorizedIssuers(addr);
      if (isAuth) {
        issuers.push({
          address: ethers.getAddress(addr),
          isOwner: addr.toLowerCase() === owner.toLowerCase(),
          isBackend: addr.toLowerCase() === wallet.address.toLowerCase(),
          status: "ACTIVE",
        });
      }
    } catch {
      // ignore
    }
  }

  return {
    contract: await c.getAddress(),
    owner: ethers.getAddress(owner),
    backendIssuer: ethers.getAddress(wallet.address),
    issuers,
  };
}

export async function addIssuerOnChain(issuerAddress) {
  if (!ethers.isAddress(issuerAddress)) {
    throw new AppError(400, "Invalid Ethereum address format");
  }
  const cleanAddr = ethers.getAddress(issuerAddress);
  return writeLock.run(async () => {
    const c = await contract();
    const isAuth = await c.authorizedIssuers(cleanAddr);
    if (isAuth) {
      throw new AppError(409, "Address is already an authorized issuer");
    }
    const tx = await c.addIssuer(cleanAddr);
    const receipt = await tx.wait();
    return {
      address: cleanAddr,
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: Number(receipt.gasUsed),
    };
  });
}

export async function removeIssuerOnChain(issuerAddress) {
  if (!ethers.isAddress(issuerAddress)) {
    throw new AppError(400, "Invalid Ethereum address format");
  }
  const cleanAddr = ethers.getAddress(issuerAddress);
  return writeLock.run(async () => {
    const c = await contract();
    const owner = await c.owner();
    if (cleanAddr.toLowerCase() === owner.toLowerCase()) {
      throw new AppError(400, "Cannot remove the contract owner as an issuer");
    }
    const isAuth = await c.authorizedIssuers(cleanAddr);
    if (!isAuth) {
      throw new AppError(409, "Address is not an authorized issuer");
    }
    const tx = await c.removeIssuer(cleanAddr);
    const receipt = await tx.wait();
    return {
      address: cleanAddr,
      txHash: receipt.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: Number(receipt.gasUsed),
    };
  });
}

export async function chainInfo() {
  const c = await contract();
  return {
    contract: await c.getAddress(),
    chainId: config.CHAIN_ID,
    chainName: config.CHAIN_NAME,
    issuer: wallet.address,
    explorer: config.EXPLORER_URL || null,
  };
}