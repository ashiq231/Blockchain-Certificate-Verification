/**
 * tests/auth.test.js
 * Tests: authentication middleware (missing token, bad token, valid token)
 * and role enforcement (student-only, admin-only routes).
 *
 * supabase.js is stubbed by loader.js via globalThis.__TEST_STUBS_CACHE__.
 */
import { test, describe } from "node:test";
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

const { createApp } = await import("../src/app.js");
const app = createApp();

const S    = globalThis.__TEST_STUBS_CACHE__;
const dbKey  = Object.keys(S || {}).find((k) => k.endsWith("supabase.js"));

// Helper: temporarily override supabase auth + profile for one test
async function withAuth({ role = "student", emailConfirmed = true } = {}, fn) {
  if (!dbKey) return fn(null);           // loader not active — graceful skip
  const lib = S[dbKey];
  const origAuth = lib.db.auth.getUser;
  const origFrom = lib.db.from;

  const userId = "user-uuid-0001";
  lib.db.auth.getUser = async () => ({
    data: {
      user: {
        id: userId,
        email: "test@diu.edu.bd",
        email_confirmed_at: emailConfirmed ? new Date().toISOString() : null,
        confirmed_at: emailConfirmed ? new Date().toISOString() : null,
        app_metadata: { role },
        user_metadata: {},
      },
    },
    error: null,
  });

  lib.db.from = (table) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: userId,
                email: "test@diu.edu.bd",
                full_name: "Test Student",
                student_id: "221-15-1234",
                department_code: "CSE",
                major_type: "NON_MAJOR",
                major_area: null,
                role,
              },
              error: null,
            }),
          }),
        }),
      };
    }
    // fallback
    const noop = () => proxy;
    const proxy = new Proxy({}, {
      get(_, p) {
        if (p === "maybeSingle") return async () => ({ data: null, error: null });
        if (p === "single")      return async () => ({ data: null, error: null });
        if (p === "then")        return (r) => r({ data: [], error: null, count: 0 });
        return noop;
      },
    });
    return proxy;
  };

  try {
    await fn("valid-test-token-for-" + role + "-" + Math.random().toString(36).slice(2));
  } finally {
    lib.db.auth.getUser = origAuth;
    lib.db.from = origFrom;
  }
}

// ─── No / bad token ──────────────────────────────────────────────────────────
describe("Authentication middleware", () => {
  test("No Authorization header → 401 on protected route", async () => {
    const res = await request(app).get("/api/student/me");
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, "UNAUTHORIZED");
  });

  test("Malformed token → 401", async () => {
    const res = await request(app)
      .get("/api/student/me")
      .set("Authorization", "Bearer bad");
    assert.equal(res.status, 401);
  });

  test("Invalid token (supabase rejects) → 401", async () => {
    // Loader active: supabase stub returns error by default
    const res = await request(app)
      .get("/api/student/me")
      .set("Authorization", "Bearer " + "a".repeat(40));
    assert.equal(res.status, 401);
  });
});

// ─── Role enforcement ────────────────────────────────────────────────────────
describe("Role enforcement", () => {
  test("Student token on admin route → 403", async () => {
    await withAuth({ role: "student" }, async (token) => {
      if (!token) return;
      const res = await request(app)
        .get("/api/admin/stats")
        .set("Authorization", `Bearer ${token}`);
      assert.equal(res.status, 403);
    });
  });

  test("Student can reach /api/student/me with valid token", async () => {
    await withAuth({ role: "student" }, async (token) => {
      if (!token) return;
      const res = await request(app)
        .get("/api/student/me")
        .set("Authorization", `Bearer ${token}`);
      // Should not be 401/403 — actual data shape depends on DB stub
      assert.notEqual(res.status, 401);
      assert.notEqual(res.status, 403);
    });
  });

  test("Unconfirmed email → 403 on student route", async () => {
    await withAuth({ role: "student", emailConfirmed: false }, async (token) => {
      if (!token) return;
      const res = await request(app)
        .get("/api/student/me")
        .set("Authorization", `Bearer ${token}`);
      assert.equal(res.status, 403);
    });
  });
});
