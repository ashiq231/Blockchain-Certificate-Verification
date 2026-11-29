/**
 * tests/helpers/app.js
 *
 * Builds a supertest-ready Express app with all heavy external dependencies
 * (blockchain, Supabase auth, IPFS, PDF renderer) replaced by lightweight
 * in-memory stubs.
 *
 * Strategy: we set process.env BEFORE any module is imported, then import
 * src/app.js.  Every module that depends on external services is shimmed via
 * the loader hook defined in tests/helpers/loader.js.  Individual tests can
 * mutate the exported `stubs` object to control stub behaviour.
 */

// ─── 1. Env must be set before config.js is first imported ─────────────────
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
process.env.UNIVERSITY_NAME           = "DIU Test";

// ─── 2. Live stubs — mutate these inside individual tests ──────────────────
export const stubs = {
  /** Default "no certificate found" — override per test. */
  readCertificate: async (_no) => null,
  versionHistory:  async (_no) => [],
  findByHash:      async (_h)  => 0,
  chainInfo: async () => ({
    contract: "0x0000000000000000000000000000000000000001",
    chainId: 31337, chainName: "Test Chain", issuer: "0x0", explorer: null,
  }),
  issueOnChain:      async () => ({ certNo: 1, txHash: "0xtx", blockNumber: 1, gasUsed: 21000, timestamp: Math.floor(Date.now() / 1000) }),
  revokeOnChain:     async () => ({ txHash: "0xrx", blockNumber: 2, gasUsed: 21000 }),
  nextCertificateNo: async () => 1,

  // supabase
  dbFrom: (_table) => mockQueryChain(),
  dbAuth: { getUser: async (_tok) => ({ data: null, error: new Error("unauthorized") }) },

  // ipfs / pdf
  sha256Hex:            (_buf)      => "0x" + "ab".repeat(32),
  uploadPdf:            async ()    => "bafytestcid",
  getPdf:               async ()    => Buffer.from("%PDF-1.4 test"),
  renderCertificatePdf: async ()    => Buffer.from("%PDF-1.4 test"),
};

// ─── 3. Mock query chain (Supabase builder pattern) ────────────────────────
function mockQueryChain(overrides = {}) {
  const chain = {};
  const proxy = new Proxy(chain, {
    get(_, prop) {
      // Terminal async methods
      if (prop === "maybeSingle") return async () => ({ data: null, error: null, count: 0 });
      if (prop === "single")      return async () => ({ data: null, error: null });
      if (prop === "then")        return (resolve) => resolve({ data: [], error: null, count: 0 });
      // Return self for chaining
      if (typeof prop === "string") return (..._args) => proxy;
      return undefined;
    },
  });
  return { ...proxy, ...overrides };
}

// ─── 4. Patch module cache so src/lib/chain.js, supabase.js etc. resolve ──
//        to our stubs.  We use a globalThis registry that the loader reads.
globalThis.__TEST_STUBS__ = stubs;

// ─── 5. Lazy app factory ───────────────────────────────────────────────────
let _app;
export async function getApp() {
  if (!_app) {
    // Import AFTER env is set and stubs are registered
    const { createApp } = await import("../../src/app.js");
    _app = createApp();
  }
  return _app;
}
