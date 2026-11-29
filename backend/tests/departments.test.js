/**
 * tests/departments.test.js
 * Tests:
 * - GET /api/public/departments (public API)
 * - listDepartments() and getDepartment() unit checks
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { listDepartments, getDepartment, DEFAULT_DEPARTMENTS } from "../src/services/departments.js";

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

describe("Departments", () => {
  describe("GET /api/public/departments", () => {
    test("returns list of departments and allowed email domains", async () => {
      const res = await request(app).get("/api/public/departments");
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.departments));
      assert.ok(res.body.departments.length > 0);
      assert.deepEqual(res.body.allowedDomains, ["diu.edu.bd"]);
      assert.equal(res.headers["cache-control"], "public, max-age=300");
    });
  });

  describe("Service: listDepartments & getDepartment", () => {
    test("listDepartments returns default departments fallback", async () => {
      const depts = await listDepartments();
      assert.ok(Array.isArray(depts));
      assert.ok(depts.some((d) => d.code === "CSE"));
      assert.ok(depts.some((d) => d.code === "SWE"));
    });

    test("getDepartment returns existing department object", async () => {
      const cse = await getDepartment("CSE");
      assert.equal(cse.code, "CSE");
      assert.equal(cse.name, "Computer Science & Engineering");
    });

    test("getDepartment throws 400 badRequest for unknown department code", async () => {
      await assert.rejects(
        async () => {
          await getDepartment("UNKNOWN_XYZ");
        },
        (err) => {
          assert.equal(err.status, 400);
          assert.match(err.message, /unknown department/i);
          return true;
        }
      );
    });
  });
});
