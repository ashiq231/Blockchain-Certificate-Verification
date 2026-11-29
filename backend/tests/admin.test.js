/**
 * tests/admin.test.js
 * Comprehensive tests for Admin portal routes:
 * - GET   /api/admin/me
 * - GET   /api/admin/stats
 * - GET   /api/admin/requests
 * - GET   /api/admin/requests/:id
 * - POST  /api/admin/requests/:id/reject
 * - GET   /api/admin/certificates
 * - GET   /api/admin/certificates/:id
 * - PATCH /api/admin/certificates/:id/visibility
 * - POST  /api/admin/certificates/:id/revoke
 * - GET   /api/admin/certificates/:id/pdf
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
process.env.ALLOWED_EMAIL_DOMAINS     = "diu.edu.bd";

const { createApp } = await import("../src/app.js");
const app = createApp();

const S = globalThis.__TEST_STUBS_CACHE__;
const dbKey = Object.keys(S || {}).find((k) => k.endsWith("supabase.js"));

function setupAdminMocks({
  certificate = null,
  certificatesList = [],
  certificateRequests = [],
  auditLogs = [],
} = {}) {
  if (!dbKey) return () => {};
  const lib = S[dbKey];
  const origAuth = lib.db.auth.getUser;
  const origFrom = lib.db.from;

  const adminUser = {
    id: "admin-uuid-001",
    email: "admin@diu.edu.bd",
    email_confirmed_at: new Date().toISOString(),
    confirmed_at: new Date().toISOString(),
    app_metadata: { role: "admin" },
    user_metadata: {},
  };

  const adminProfile = {
    id: adminUser.id,
    email: adminUser.email,
    full_name: "Admin User",
    student_id: null,
    department_code: null,
    major_type: "NON_MAJOR",
    major_area: null,
    role: "admin",
    created_at: new Date().toISOString(),
  };

  lib.db.auth.getUser = async () => ({
    data: { user: adminUser },
    error: null,
  });

  lib.db.from = (table) => {
    if (table === "profiles") {
      return {
        select: (_fields, opts) => ({
          eq: () => ({
            maybeSingle: async () => ({ data: adminProfile, error: null }),
            then: (r) => r({ count: 5, error: null }),
          }),
        }),
      };
    }

    if (table === "certificates") {
      return {
        select: (_fields, opts) => {
          if (opts?.head) {
            return {
              eq: () => ({
                eq: async () => ({ count: 1, error: null }),
                then: (r) => r({ count: 10, error: null }),
              }),
            };
          }
          return {
            order: () => ({
              limit: async () => ({ data: certificatesList, error: null }),
            }),
            eq: (col, val) => ({
              maybeSingle: async () => ({ data: certificate, error: null }),
              then: (r) => r({ data: certificate ? [certificate] : [], error: null }),
            }),
          };
        },
        update: () => ({
          eq: async () => ({ data: null, error: null }),
        }),
      };
    }

    if (table === "certificate_requests") {
      return {
        select: (_fields, opts) => {
          if (opts?.head) {
            return {
              eq: () => ({
                eq: async () => ({ count: 2, error: null }),
              }),
            };
          }
          return {
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({ data: certificateRequests, error: null }),
                }),
              }),
              maybeSingle: async () => ({
                data: certificateRequests[0] || null,
                error: null,
              }),
            }),
            order: () => ({
              limit: async () => ({ data: certificateRequests, error: null }),
            }),
          };
        },
        update: () => ({
          eq: () => ({
            eq: async () => ({ data: null, error: null }),
          }),
        }),
      };
    }

    if (table === "audit_logs") {
      const chain = {
        select: () => chain,
        order: () => chain,
        eq: () => chain,
        or: () => chain,
        range: async () => ({ data: auditLogs, count: auditLogs.length, error: null }),
        insert: async () => ({ error: null }),
      };
      return chain;
    }

    if (table === "verification_logs" || table === "notifications" || table === "activity_logs") {
      return {
        select: (_fields, opts) => ({
          then: (r) => r({ count: 42, data: [], error: null }),
        }),
        insert: async () => ({ error: null }),
      };
    }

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

  return () => {
    lib.db.auth.getUser = origAuth;
    lib.db.from = origFrom;
  };
}

const token = () => "test-token-admin-" + Math.random().toString(36).slice(2);

describe("Admin Routes", () => {
  describe("GET /api/admin/me", () => {
    test("returns admin profile info", async () => {
      const cleanup = setupAdminMocks();
      try {
        const res = await request(app)
          .get("/api/admin/me")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.email, "admin@diu.edu.bd");
        assert.equal(res.body.fullName, "Admin User");
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/admin/stats", () => {
    test("returns dashboard stats", async () => {
      const cleanup = setupAdminMocks({
        certificateRequests: [
          { id: "req-1", type: "NEW", status: "PENDING", created_at: new Date().toISOString(), profiles: { email: "student@diu.edu.bd" } },
        ],
      });
      try {
        const res = await request(app)
          .get("/api/admin/stats")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.ok("requests" in res.body);
        assert.ok("certificates" in res.body);
        assert.equal(res.body.verifications, 42);
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/admin/requests", () => {
    test("lists certificate requests", async () => {
      const cleanup = setupAdminMocks({
        certificateRequests: [
          { id: "req-1", type: "NEW", status: "PENDING", created_at: new Date().toISOString(), profiles: { email: "student@diu.edu.bd" } },
        ],
      });
      try {
        const res = await request(app)
          .get("/api/admin/requests?type=NEW&status=PENDING")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.requests.length, 1);
        assert.equal(res.body.requests[0].id, "req-1");
      } finally {
        cleanup();
      }
    });
  });

  describe("POST /api/admin/requests/:id/reject", () => {
    test("rejects request with a valid note", async () => {
      const validUuid = "123e4567-e89b-12d3-a456-426614174000";
      const cleanup = setupAdminMocks({
        certificateRequests: [
          { id: validUuid, type: "NEW", status: "PENDING", user_id: "user-1", profiles: { email: "student@diu.edu.bd" } },
        ],
      });
      try {
        const res = await request(app)
          .post(`/api/admin/requests/${validUuid}/reject`)
          .set("Authorization", `Bearer ${token()}`)
          .send({ note: "CGPA does not match official transcript records." });

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/admin/certificates", () => {
    test("returns list of certificates", async () => {
      const cleanup = setupAdminMocks({
        certificatesList: [
          {
            cert_no: 1,
            full_name: "Alice",
            student_id: "221-15-1234",
            department_code: "CSE",
            status: "VALID",
            visible: true,
            issued_at: new Date().toISOString(),
            profiles: { email: "alice@diu.edu.bd" },
          },
        ],
      });
      try {
        const res = await request(app)
          .get("/api/admin/certificates")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.certificates.length, 1);
        assert.equal(res.body.certificates[0].certificateId, "DIU-000001");
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/admin/certificates/:id", () => {
    test("returns certificate details for valid cert ID", async () => {
      const cleanup = setupAdminMocks({
        certificate: {
          id: "cert-uuid-1",
          cert_no: 1,
          full_name: "Alice",
          student_id: "221-15-1234",
          department_code: "CSE",
          status: "VALID",
          visible: true,
          ipfs_cid: "bafytest",
          file_hash: "0x" + "ab".repeat(32),
          profiles: { email: "alice@diu.edu.bd" },
        },
      });
      try {
        const res = await request(app)
          .get("/api/admin/certificates/DIU-000001")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.certificate.certificateId, "DIU-000001");
        assert.equal(res.body.certificate.full_name, "Alice");
      } finally {
        cleanup();
      }
    });
  });

  describe("PATCH /api/admin/certificates/:id/visibility", () => {
    test("toggles certificate visibility", async () => {
      const cleanup = setupAdminMocks({
        certificate: {
          id: "cert-uuid-1",
          cert_no: 1,
          status: "VALID",
          visible: false,
          user_id: "user-1",
          profiles: { email: "alice@diu.edu.bd" },
        },
      });
      try {
        const res = await request(app)
          .patch("/api/admin/certificates/DIU-000001/visibility")
          .set("Authorization", `Bearer ${token()}`)
          .send({ visible: true });

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
        assert.equal(res.body.visible, true);
      } finally {
        cleanup();
      }
    });
  });

  describe("POST /api/admin/certificates/:id/revoke", () => {
    test("revokes a valid certificate", async () => {
      const cleanup = setupAdminMocks({
        certificate: {
          id: "cert-uuid-1",
          cert_no: 1,
          status: "VALID",
          user_id: "user-1",
          profiles: { email: "alice@diu.edu.bd" },
        },
      });
      try {
        const res = await request(app)
          .post("/api/admin/certificates/DIU-000001/revoke")
          .set("Authorization", `Bearer ${token()}`)
          .send({ reason: "Disciplinary action taken against student." });

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
        assert.ok("txHash" in res.body);
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/admin/certificates/:id/pdf", () => {
    test("retrieves certificate pdf", async () => {
      const cleanup = setupAdminMocks({
        certificate: {
          id: "cert-uuid-1",
          cert_no: 1,
          status: "VALID",
          ipfs_cid: "bafytest",
          file_hash: "0x" + "ab".repeat(32),
          profiles: { email: "alice@diu.edu.bd" },
        },
      });
      try {
        const res = await request(app)
          .get("/api/admin/certificates/DIU-000001/pdf")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.headers["content-type"], "application/pdf");
      } finally {
        cleanup();
      }
    });
  });

  describe("POST /api/admin/certificates/:id/reconcile", () => {
    test("reconciles certificate state from blockchain", async () => {
      const cleanup = setupAdminMocks({
        certificate: {
          id: "cert-uuid-1",
          cert_no: 1,
          status: "VALID",
          profiles: { email: "alice@diu.edu.bd" },
        },
      });
      try {
        const res = await request(app)
          .post("/api/admin/certificates/DIU-000001/reconcile")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
        assert.equal(res.body.reconciled, true);
      } finally {
        cleanup();
      }
    });
  });

  describe("Authorized Issuers Management", () => {
    test("GET /api/admin/issuers lists issuers", async () => {
      const cleanup = setupAdminMocks();
      try {
        const res = await request(app)
          .get("/api/admin/issuers")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.ok(Array.isArray(res.body.issuers));
        assert.equal(res.body.issuers.length, 1);
        assert.equal(res.body.issuers[0].status, "ACTIVE");
      } finally {
        cleanup();
      }
    });

    test("POST /api/admin/issuers adds a new issuer", async () => {
      const cleanup = setupAdminMocks();
      try {
        const res = await request(app)
          .post("/api/admin/issuers")
          .set("Authorization", `Bearer ${token()}`)
          .send({ address: "0x3333333333333333333333333333333333333333" });

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
        assert.equal(res.body.address, "0x3333333333333333333333333333333333333333");
      } finally {
        cleanup();
      }
    });

    test("DELETE /api/admin/issuers/:address removes an issuer", async () => {
      const cleanup = setupAdminMocks();
      try {
        const res = await request(app)
          .delete("/api/admin/issuers/0x3333333333333333333333333333333333333333")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
      } finally {
        cleanup();
      }
    });
  });

  describe("Audit Trail", () => {
    test("GET /api/admin/audit-logs returns paginated audit logs", async () => {
      const mockLog = {
        id: 101,
        actor_id: "admin-uuid-001",
        action: "REQUEST_APPROVED",
        entity: "certificate_request",
        entity_id: "req-uuid-1",
        details: { cert_no: 4, tx: "0xabc123" },
        ip: "127.0.0.1",
        created_at: new Date().toISOString(),
        profiles: { email: "admin@diu.edu.bd", full_name: "Admin User", role: "admin" },
      };
      const cleanup = setupAdminMocks({ auditLogs: [mockLog] });
      try {
        const res = await request(app)
          .get("/api/admin/audit-logs?action=REQUEST_APPROVED&limit=25&offset=0")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.total, 1);
        assert.equal(res.body.logs.length, 1);
        assert.equal(res.body.logs[0].action, "REQUEST_APPROVED");
        assert.equal(res.body.logs[0].entityId, "req-uuid-1");
        assert.equal(res.body.logs[0].actor.email, "admin@diu.edu.bd");
      } finally {
        cleanup();
      }
    });
  });
});

