/**
 * tests/helpers/hooks.js
 *
 * ESM customization hooks (resolve + load) for the test suite.
 * Registered by loader.js via `register()`.
 *
 * HOW IT WORKS
 * ────────────
 * 1. resolve() tags matching file URLs with ?__stub__=1
 * 2. load() intercepts tagged URLs and emits self-contained inline ESM
 *    that creates stubs and caches them on globalThis.__TEST_STUBS_CACHE__
 *    (the generated code runs in the main thread, so globalThis is shared).
 */
import { fileURLToPath } from "node:url";
import path from "node:path";

// ─── Path map ────────────────────────────────────────────────────────────────
// We can't call factory functions from the hooks thread — they'd populate a
// *different* globalThis.  Instead, resolve() tags the URL; load() emits pure
// source code that each test process evaluates in its own main thread.

let ROOT;

export function initialize(data) {
  ROOT = data.root;
}

function stubPaths() {
  return {
    [path.join(ROOT, "lib", "chain.js")]: "chain",
    [path.join(ROOT, "lib", "supabase.js")]: "supabase",
    [path.join(ROOT, "lib", "ipfs.js")]: "ipfs",
    [path.join(ROOT, "lib", "pdf.js")]: "pdf",
  };
}

// ─── Inline source generators ────────────────────────────────────────────────
// These return the full ESM source for the stubbed module.  The generated code
// runs in the main thread so it CAN read/write globalThis.__TEST_STUBS__ and
// globalThis.__TEST_STUBS_CACHE__.

const SOURCES = {
  chain: (cleanPath) => `
const __e = {
  STATUS:    ["NONE", "VALID", "REVOKED", "SUPERSEDED"],
  writeLock: { run: (fn) => fn() },
  getContract:       async () => ({}),
  readCertificate:   async () => null,
  versionHistory:    async () => [],
  findByHash:        async () => 0,
  chainInfo:         async () => ({ contract: "0x0", chainId: 31337, chainName: "Test", issuer: "0x0", explorer: null }),
  issueOnChain:      async () => ({ certNo: 1, txHash: "0xtx", blockNumber: 1, gasUsed: 21000, timestamp: 0 }),
  revokeOnChain:     async () => ({ txHash: "0xrx", blockNumber: 2, gasUsed: 21000 }),
  nextCertificateNo: async () => 1,
  reconcileCertificate: async () => ({ reconciled: true, oldStatus: "VALID", newStatus: "REVOKED" }),
  listIssuers:       async () => ({ contract: "0x1111111111111111111111111111111111111111", owner: "0x2222222222222222222222222222222222222222", backendIssuer: "0x2222222222222222222222222222222222222222", issuers: [{ address: "0x2222222222222222222222222222222222222222", isOwner: true, isBackend: true, status: "ACTIVE" }] }),
  addIssuerOnChain:  async (addr) => ({ address: addr, txHash: "0xadd", blockNumber: 3, gasUsed: 25000 }),
  removeIssuerOnChain: async (addr) => ({ address: addr, txHash: "0xrem", blockNumber: 4, gasUsed: 25000 }),
};
globalThis.__TEST_STUBS_CACHE__ ??= {};
globalThis.__TEST_STUBS_CACHE__[${JSON.stringify(cleanPath)}] = __e;

export const STATUS = __e.STATUS;
export const writeLock = __e.writeLock;
export const getContract = (...a) => __e.getContract(...a);
export const readCertificate = (...a) => __e.readCertificate(...a);
export const versionHistory = (...a) => __e.versionHistory(...a);
export const findByHash = (...a) => __e.findByHash(...a);
export const chainInfo = (...a) => __e.chainInfo(...a);
export const issueOnChain = (...a) => __e.issueOnChain(...a);
export const revokeOnChain = (...a) => __e.revokeOnChain(...a);
export const nextCertificateNo = (...a) => __e.nextCertificateNo(...a);
export const reconcileCertificate = (...a) => __e.reconcileCertificate(...a);
export const listIssuers = (...a) => __e.listIssuers(...a);
export const addIssuerOnChain = (...a) => __e.addIssuerOnChain(...a);
export const removeIssuerOnChain = (...a) => __e.removeIssuerOnChain(...a);
`,

  supabase: (cleanPath) => `
function makeQueryProxy() {
  function noop() { return proxy; }
  const proxy = new Proxy({}, {
    get(_, prop) {
      if (prop === "maybeSingle") return async () => ({ data: null, error: null, count: 0 });
      if (prop === "single")      return async () => ({ data: null, error: null });
      if (prop === "then")        return (resolve) => resolve({ data: [], error: null, count: 0 });
      if (typeof prop === "string") return noop;
      return undefined;
    },
  });
  return proxy;
}
const __e = {
  db: {
    from: (table) => makeQueryProxy(),
    auth: { getUser: async () => ({ data: null, error: new Error("no token") }) },
  },
  must: (r, _label) => { if (r?.error) throw new Error(r.error.message); return r && "data" in r ? r.data : r; },
};
globalThis.__TEST_STUBS_CACHE__ ??= {};
globalThis.__TEST_STUBS_CACHE__[${JSON.stringify(cleanPath)}] = __e;

export const db = new Proxy({}, {
  get(_, prop) {
    return __e.db[prop];
  },
});
export const must = (...a) => __e.must(...a);
`,

  ipfs: (cleanPath) => `
const __e = {
  sha256Hex: () => "0x" + "ab".repeat(32),
  uploadPdf: async () => "bafytest",
  getPdf:    async () => Buffer.from("%PDF"),
};
globalThis.__TEST_STUBS_CACHE__ ??= {};
globalThis.__TEST_STUBS_CACHE__[${JSON.stringify(cleanPath)}] = __e;

export const sha256Hex = (...a) => __e.sha256Hex(...a);
export const uploadPdf = (...a) => __e.uploadPdf(...a);
export const getPdf    = (...a) => __e.getPdf(...a);
`,

  pdf: (cleanPath) => `
const __e = {
  renderCertificatePdf: async () => Buffer.from("%PDF"),
};
globalThis.__TEST_STUBS_CACHE__ ??= {};
globalThis.__TEST_STUBS_CACHE__[${JSON.stringify(cleanPath)}] = __e;

export const renderCertificatePdf = (...a) => __e.renderCertificatePdf(...a);
`,
};

// ─── resolve hook ────────────────────────────────────────────────────────────
export async function resolve(specifier, context, nextResolve) {
  const resolved = await nextResolve(specifier, context);
  if (resolved.url.startsWith("file:")) {
    const filePath = fileURLToPath(resolved.url);
    const map = stubPaths();
    if (map[filePath]) {
      return { ...resolved, url: resolved.url + "?__stub__=" + map[filePath] };
    }
  }
  return resolved;
}

// ─── load hook ───────────────────────────────────────────────────────────────
export async function load(url, context, nextLoad) {
  const m = url.match(/\?__stub__=(\w+)$/);
  if (m) {
    const kind = m[1];
    const cleanPath = fileURLToPath(url.replace(/\?__stub__=\w+$/, ""));
    const source = SOURCES[kind](cleanPath);
    return { format: "module", source, shortCircuit: true };
  }
  return nextLoad(url, context);
}
