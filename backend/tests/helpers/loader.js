/**
 * tests/helpers/loader.js
 *
 * ESM loader hook for the test suite.  Intercepts imports of heavy modules
 * that connect to real external services and returns lightweight stubs instead.
 *
 * Registered via:  node --import ./tests/helpers/loader.js --test tests/*.test.js
 *
 * HOW IT WORKS
 * ────────────
 * 1. resolveHook() tags matching file URLs with ?__stub__=1
 * 2. loadHook() intercepts tagged URLs and emits inline ESM that reads
 *    from globalThis.__TEST_STUBS_CACHE__ (populated by resolveHook).
 *
 * Individual tests can mutate the cached export object at runtime to change
 * stub behaviour for a single test.
 */

import { register }            from "node:module";
import { fileURLToPath }       from "node:url";
import path                    from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../../src");

// Absolute paths of the modules we want to replace
const STUB_PATHS = {
  [path.join(ROOT, "lib", "chain.js")]: chainStub,
  [path.join(ROOT, "lib", "supabase.js")]: supabaseStub,
  [path.join(ROOT, "lib", "ipfs.js")]: ipfsStub,
  [path.join(ROOT, "lib", "pdf.js")]: pdfStub,
};

// ─── Stub factories ──────────────────────────────────────────────────────────

function chainStub() {
  const s = globalThis.__TEST_STUBS__ || {};
  return {
    STATUS:    ["NONE", "VALID", "REVOKED", "SUPERSEDED"],
    writeLock: { run: (fn) => fn() },
    getContract:       async () => ({}),
    readCertificate:   (...a) => (s.readCertificate   ?? (async () => null))(...a),
    versionHistory:    (...a) => (s.versionHistory    ?? (async () => []))(...a),
    findByHash:        (...a) => (s.findByHash        ?? (async () => 0))(...a),
    chainInfo:         (...a) => (s.chainInfo         ?? (async () => ({ contract: "0x0", chainId: 31337, chainName: "Test", issuer: "0x0", explorer: null })))(...a),
    issueOnChain:      (...a) => (s.issueOnChain      ?? (async () => ({ certNo: 1, txHash: "0xtx", blockNumber: 1, gasUsed: 21000, timestamp: 0 })))(...a),
    revokeOnChain:     (...a) => (s.revokeOnChain     ?? (async () => ({ txHash: "0xrx", blockNumber: 2, gasUsed: 21000 })))(...a),
    nextCertificateNo: (...a) => (s.nextCertificateNo ?? (async () => 1))(...a),
  };
}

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

function supabaseStub() {
  const s = globalThis.__TEST_STUBS__ || {};
  const from = (table) => (s.dbFrom ? s.dbFrom(table) : makeQueryProxy());
  const auth = s.dbAuth ?? { getUser: async () => ({ data: null, error: new Error("no token") }) };
  const db   = { from, auth };
  const must = (r, _label) => {
    if (r?.error) throw new Error(r.error.message);
    return r?.data ?? r;
  };
  return { db, must };
}

function ipfsStub() {
  const s = globalThis.__TEST_STUBS__ || {};
  return {
    sha256Hex: (...a) => (s.sha256Hex ?? (() => "0x" + "ab".repeat(32)))(...a),
    uploadPdf: (...a) => (s.uploadPdf ?? (async () => "bafytest"))(...a),
    getPdf:    (...a) => (s.getPdf    ?? (async () => Buffer.from("%PDF")))(...a),
  };
}

function pdfStub() {
  const s = globalThis.__TEST_STUBS__ || {};
  return {
    renderCertificatePdf: (...a) => (s.renderCertificatePdf ?? (async () => Buffer.from("%PDF")))(...a),
  };
}

// ─── Loader hook: resolve ────────────────────────────────────────────────────
export async function resolve(specifier, context, nextResolve) {
  const resolved = await nextResolve(specifier, context);
  if (resolved.url.startsWith("file:")) {
    const filePath = fileURLToPath(resolved.url);
    if (STUB_PATHS[filePath]) {
      return { ...resolved, url: resolved.url + "?__stub__=1" };
    }
  }
  return resolved;
}

// ─── Loader hook: load ───────────────────────────────────────────────────────
export async function load(url, context, nextLoad) {
  if (url.includes("?__stub__=1")) {
    const cleanPath = fileURLToPath(url.replace("?__stub__=1", ""));
    const factory   = STUB_PATHS[cleanPath];
    const exports   = factory();

    // Cache so the generated ESM body can reference it
    globalThis.__TEST_STUBS_CACHE__ ??= {};
    globalThis.__TEST_STUBS_CACHE__[cleanPath] = exports;

    const keys   = Object.keys(exports);
    const cacheRef = `globalThis.__TEST_STUBS_CACHE__[${JSON.stringify(cleanPath)}]`;
    const source = [
      `const __e = ${cacheRef};`,
      ...keys.map((k) => `export const ${k} = __e[${JSON.stringify(k)}];`),
    ].join("\n");

    return { format: "module", source, shortCircuit: true };
  }
  return nextLoad(url, context);
}
