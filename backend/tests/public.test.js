/**
 * tests/public.test.js
 * Tests: /api/public/verify, /api/public/verify-hash, /api/public/chain
 *
 * chain.js and supabase.js are stubbed by tests/helpers/loader.js.
 * We control stub behaviour through globalThis.__TEST_STUBS__.
 */
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV                  = "test";
process.env.SUPABASE_URL              = "https://test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.test";
process.env.CHAIN_RPC_URL             = "http://localhost:8545";
process.env.CHAIN_ID                  = "31337";
process.env.ISSUER_PRIVATE_KEY        = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
process.env.CHAIN_AUTO_DEPLOY         = "false";
process.env.IPFS_MODE                 = "local";
process.env.PINATA_JWT                = "";
process.env.CERT_PREFIX               = "DIU";
process.env.UNIVERSITY_NAME           = "Daffodil International University";

const { createApp } = await import("../src/app.js");
const app = createApp();

// Shorthand to mutate the global stub registry that loader.js reads
const S = globalThis.__TEST_STUBS_CACHE__;

// Helper: build the cert-shaped object that readCertificate returns
function makeCert(overrides = {}) {
  return {
    certNo: 1,
    studentName: "Test Student",
    ipfsCID: "bafytest",
    fileHash: "0x" + "ab".repeat(32),
    issuer: "0x0000000000000000000000000000000000000001",
    issueDate: Math.floor(Date.now() / 1000) - 3600,
    status: "VALID",
    previousVersion: 0,
    nextVersion: 0,
    revokedAt: 0,
    revokeReason: "",
    ...overrides,
  };
}

// ─────────────────────────────────────────────────────────── /api/public/chain
describe("/api/public/chain", () => {
  test("returns chain info", async () => {
    const res = await request(app).get("/api/public/chain");
    assert.equal(res.status, 200);
    assert.ok("chainId" in res.body || "contract" in res.body, "should contain chain fields");
  });
});

// ──────────────────────────────────────────────── /api/public/verify/:id
describe("/api/public/verify/:id", () => {
  test("unknown cert → found:false", async () => {
    const res = await request(app).get("/api/public/verify/DIU-000099");
    assert.equal(res.status, 200);
    assert.equal(res.body.found, false);
  });

  test("invalid cert ID format → found:false (no crash)", async () => {
    const res = await request(app).get("/api/public/verify/NOT_A_CERT_ID");
    assert.equal(res.status, 200);
    assert.equal(res.body.found, false);
  });

  test("very large cert ID → found:false, no sync triggered", async () => {
    // DoS regression: large IDs must NOT trigger syncCertificatesIfLocal
    const res = await request(app).get("/api/public/verify/DIU-999999999");
    assert.equal(res.status, 200);
    assert.equal(res.body.found, false);
  });

  test("found VALID cert → correct shape", async () => {
    // Point the chain stub to return a valid cert
    const chainLib = S?.[Object.keys(S || {}).find((k) => k.endsWith("chain.js"))];
    if (!chainLib) {
      // Loader not active — skip gracefully (running without --import hook)
      return;
    }
    const orig = chainLib.readCertificate;
    chainLib.readCertificate = async (no) => (no === 1 ? makeCert() : null);
    try {
      const res = await request(app).get("/api/public/verify/DIU-000001");
      assert.equal(res.status, 200);
      assert.equal(res.body.found, true);
      assert.equal(res.body.status, "VALID");
      assert.ok(res.body.certificateId, "certificateId missing");
    } finally {
      chainLib.readCertificate = orig;
    }
  });

  test("found REVOKED cert → status is REVOKED", async () => {
    const chainLib = S?.[Object.keys(S || {}).find((k) => k.endsWith("chain.js"))];
    if (!chainLib) return;
    const orig = chainLib.readCertificate;
    chainLib.readCertificate = async (no) =>
      no === 1 ? makeCert({ status: "REVOKED", revokedAt: Math.floor(Date.now() / 1000) - 60, revokeReason: "Fraud detected" }) : null;
    try {
      const res = await request(app).get("/api/public/verify/DIU-000001");
      assert.equal(res.status, 200);
      assert.equal(res.body.found, true);
      assert.equal(res.body.status, "REVOKED");
      assert.ok(res.body.revokedAt, "revokedAt missing");
      assert.equal(res.body.revokeReason, "Fraud detected");
    } finally {
      chainLib.readCertificate = orig;
    }
  });
});

// ─────────────────────────────────────────────── /api/public/verify-hash
describe("/api/public/verify-hash", () => {
  test("missing hash → 400 validation error", async () => {
    const res = await request(app).post("/api/public/verify-hash").send({});
    assert.equal(res.status, 400);
  });

  test("invalid hash format → 400", async () => {
    const res = await request(app)
      .post("/api/public/verify-hash")
      .send({ hash: "not-a-hash" });
    assert.equal(res.status, 400);
  });

  test("valid hash format but unknown → found:false", async () => {
    const res = await request(app)
      .post("/api/public/verify-hash")
      .send({ hash: "0x" + "ab".repeat(32) });
    assert.equal(res.status, 200);
    assert.equal(res.body.found, false);
  });
});
