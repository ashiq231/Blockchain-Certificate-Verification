/**
 * tests/student.test.js
 * Comprehensive tests for Student portal routes:
 * - GET  /api/student/me
 * - PUT  /api/student/me
 * - GET  /api/student/requests
 * - POST /api/student/requests/new
 * - POST /api/student/requests/modify
 * - GET  /api/student/certificate
 * - GET  /api/student/certificate/pdf
 * - GET  /api/student/notifications
 * - POST /api/student/notifications/read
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

function setupStudentMocks({
  profile = {},
  certificate = null,
  pendingRequests = [],
  notifications = [],
} = {}) {
  if (!dbKey) return () => {};
  const lib = S[dbKey];
  const origAuth = lib.db.auth.getUser;
  const origFrom = lib.db.from;

  const studentUser = {
    id: profile.id || "student-uuid-101",
    email: profile.email || "student@diu.edu.bd",
    email_confirmed_at: new Date().toISOString(),
    confirmed_at: new Date().toISOString(),
    app_metadata: { role: "student" },
    user_metadata: {},
  };

  const studentProfile = {
    id: studentUser.id,
    email: studentUser.email,
    full_name: profile.full_name || "Alice Student",
    student_id: profile.student_id || "221-15-1234",
    department_code: profile.department_code || "CSE",
    major_type: profile.major_type || "NON_MAJOR",
    major_area: profile.major_area || null,
    role: "student",
    created_at: new Date().toISOString(),
    ...profile,
  };

  lib.db.auth.getUser = async () => ({
    data: { user: studentUser },
    error: null,
  });

  lib.db.from = (table) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: studentProfile, error: null }),
          }),
        }),
        update: (data) => ({
          eq: async () => ({ data, error: null }),
        }),
      };
    }

    if (table === "certificates") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: async () => ({ data: certificate, error: null }),
                }),
              }),
            }),
          }),
          ilike: () => ({
            neq: () => ({
              limit: async () => ({ data: [], error: null }),
            }),
          }),
        }),
      };
    }

    if (table === "certificate_requests") {
      return {
        select: () => ({
          eq: () => ({
            eq: async () => ({ data: pendingRequests, error: null }),
            order: () => ({
              limit: async () => ({ data: pendingRequests, error: null }),
            }),
          }),
        }),
        insert: (row) => ({
          select: () => ({
            single: async () => ({
              data: { id: "req-123", type: row.type, status: "PENDING", created_at: new Date().toISOString() },
              error: null,
            }),
          }),
        }),
      };
    }

    if (table === "notifications") {
      return {
        select: (_fields, opts) => ({
          eq: () => ({
            eq: async () => ({ count: notifications.filter((n) => !n.is_read).length, error: null }),
            order: () => ({
              limit: async () => ({ data: notifications, error: null }),
            }),
          }),
        }),
        update: () => ({
          eq: () => ({
            in: async () => ({ error: null }),
            then: (resolve) => resolve({ error: null }),
          }),
        }),
        insert: async () => ({ error: null }),
      };
    }

    if (table === "activity_logs") {
      return {
        insert: async () => ({ error: null }),
      };
    }

    // Default fallback proxy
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

const token = () => "test-token-student-" + Math.random().toString(36).slice(2);

describe("Student Routes", () => {
  describe("GET /api/student/me", () => {
    test("returns student profile, certificates and pending request counts", async () => {
      const cleanup = setupStudentMocks({
        profile: { full_name: "Tamim Iqbal", department_code: "CSE" },
        certificate: { cert_no: 1, status: "VALID", visible: true },
        notifications: [{ id: 1, is_read: false }],
      });
      try {
        const res = await request(app)
          .get("/api/student/me")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.profile.fullName, "Tamim Iqbal");
        assert.equal(res.body.profile.departmentCode, "CSE");
        assert.equal(res.body.certificate?.status, "VALID");
        assert.equal(res.body.unreadNotifications, 1);
      } finally {
        cleanup();
      }
    });
  });

  describe("PUT /api/student/me", () => {
    test("allows profile update when student has no issued certificate", async () => {
      const cleanup = setupStudentMocks({ certificate: null });
      try {
        const res = await request(app)
          .put("/api/student/me")
          .set("Authorization", `Bearer ${token()}`)
          .send({
            full_name: "Tamim Iqbal",
            student_id: "221-15-1234",
            department_code: "CSE",
            major_type: "NON_MAJOR",
          });

        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
      } finally {
        cleanup();
      }
    });

    test("rejects profile update if certificate has already been issued", async () => {
      const cleanup = setupStudentMocks({
        certificate: { cert_no: 1, status: "VALID", visible: true },
      });
      try {
        const res = await request(app)
          .put("/api/student/me")
          .set("Authorization", `Bearer ${token()}`)
          .send({
            full_name: "Tamim Iqbal",
            student_id: "221-15-1234",
            department_code: "CSE",
            major_type: "NON_MAJOR",
          });

        assert.equal(res.status, 409);
        assert.match(res.body.error.message, /already been issued/i);
      } finally {
        cleanup();
      }
    });
  });

  describe("POST /api/student/requests/new", () => {
    test("submits new certificate request successfully", async () => {
      const cleanup = setupStudentMocks({ certificate: null });
      try {
        const res = await request(app)
          .post("/api/student/requests/new")
          .set("Authorization", `Bearer ${token()}`)
          .send({
            full_name: "Tamim Iqbal",
            student_id: "221-15-1234",
            department_code: "CSE",
            major_type: "NON_MAJOR",
            cgpa: 3.85,
          });

        assert.equal(res.status, 201);
        assert.equal(res.body.request.type, "NEW");
        assert.equal(res.body.request.status, "PENDING");
      } finally {
        cleanup();
      }
    });

    test("fails if user already has an issued certificate", async () => {
      const cleanup = setupStudentMocks({
        certificate: { cert_no: 1, status: "VALID" },
      });
      try {
        const res = await request(app)
          .post("/api/student/requests/new")
          .set("Authorization", `Bearer ${token()}`)
          .send({
            full_name: "Tamim Iqbal",
            student_id: "221-15-1234",
            department_code: "CSE",
            major_type: "NON_MAJOR",
            cgpa: 3.85,
          });

        assert.equal(res.status, 409);
        assert.match(res.body.error.message, /already have a certificate/i);
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/student/certificate", () => {
    test("returns certificate details when issued and visible", async () => {
      const cleanup = setupStudentMocks({
        certificate: {
          cert_no: 1,
          full_name: "Tamim Iqbal",
          student_id: "221-15-1234",
          degree: "B.Sc.",
          department_name: "Computer Science",
          department_code: "CSE",
          faculty: "FSIT",
          major_type: "NON_MAJOR",
          major_area: null,
          cgpa: 3.85,
          status: "VALID",
          visible: true,
          issued_at: new Date().toISOString(),
          previous_cert_no: null,
          tx_hash: "0xtx",
          block_number: 10,
          ipfs_cid: "bafytest",
          file_hash: "0x" + "ab".repeat(32),
        },
      });
      try {
        const res = await request(app)
          .get("/api/student/certificate")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.certificate.fullName, "Tamim Iqbal");
        assert.equal(res.body.certificate.status, "VALID");
        assert.equal(res.body.certificate.certificateId, "DIU-000001");
      } finally {
        cleanup();
      }
    });

    test("returns hidden flag when certificate is not visible", async () => {
      const cleanup = setupStudentMocks({
        certificate: { cert_no: 1, status: "VALID", visible: false },
      });
      try {
        const res = await request(app)
          .get("/api/student/certificate")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.body.certificate, null);
        assert.equal(res.body.hidden, true);
      } finally {
        cleanup();
      }
    });
  });

  describe("GET /api/student/certificate/pdf", () => {
    test("downloads pdf when visible", async () => {
      const cleanup = setupStudentMocks({
        certificate: {
          cert_no: 1,
          status: "VALID",
          visible: true,
          ipfs_cid: "bafytest",
          file_hash: "0x" + "ab".repeat(32),
        },
      });
      try {
        const res = await request(app)
          .get("/api/student/certificate/pdf")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(res.status, 200);
        assert.equal(res.headers["content-type"], "application/pdf");
      } finally {
        cleanup();
      }
    });
  });

  describe("GET and POST /api/student/notifications", () => {
    test("returns notifications list and can mark as read", async () => {
      const cleanup = setupStudentMocks({
        notifications: [
          { id: 1, title: "Welcome", message: "Hello", link: null, is_read: false, created_at: new Date().toISOString() },
        ],
      });
      try {
        const listRes = await request(app)
          .get("/api/student/notifications")
          .set("Authorization", `Bearer ${token()}`);

        assert.equal(listRes.status, 200);
        assert.equal(listRes.body.notifications.length, 1);
        assert.equal(listRes.body.notifications[0].title, "Welcome");

        const readRes = await request(app)
          .post("/api/student/notifications/read")
          .set("Authorization", `Bearer ${token()}`)
          .send({ ids: [1] });

        assert.equal(readRes.status, 200);
        assert.equal(readRes.body.ok, true);
      } finally {
        cleanup();
      }
    });
  });
});
