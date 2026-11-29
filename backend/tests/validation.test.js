/**
 * tests/validation.test.js
 *
 * Tests input validation schemas without needing real auth or DB.
 * Routes return 400 before auth middleware if the Content-Type / body is wrong
 * (body-parser fires first).  For schema validation we call the Zod schemas
 * directly — fast, zero side-effects.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

// ─── Bring in schemas directly (no external deps) ───────────────────────────
import {
  fullName, studentId, departmentCode, majorType, majorArea, cgpa,
  applySchema, revokeSchema, hashSchema, visibilitySchema,
} from "../src/lib/schemas.js";

// ─── format.js helpers ───────────────────────────────────────────────────────
process.env.NODE_ENV     = "test";
process.env.SUPABASE_URL = "https://test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.test";
process.env.CHAIN_RPC_URL = "http://localhost:8545";
process.env.CHAIN_ID     = "31337";
process.env.ISSUER_PRIVATE_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
process.env.CHAIN_AUTO_DEPLOY = "false";
process.env.IPFS_MODE    = "local";
process.env.PINATA_JWT   = "";
process.env.CERT_PREFIX  = "DIU";

import { certLabel, parseCertNo, maskStudentId, majorText, emailDomainAllowed } from "../src/lib/format.js";

// ─── certLabel / parseCertNo ─────────────────────────────────────────────────
describe("certLabel / parseCertNo", () => {
  test("certLabel pads to 6 digits", () => {
    assert.equal(certLabel(1),   "DIU-000001");
    assert.equal(certLabel(999), "DIU-000999");
    assert.equal(certLabel(1_000_000), "DIU-1000000");
  });

  test("parseCertNo parses labelled IDs", () => {
    assert.equal(parseCertNo("DIU-000001"), 1);
    assert.equal(parseCertNo("DIU-1"),      1);
    assert.equal(parseCertNo("1"),          1);
    assert.equal(parseCertNo("diu-000099"), 99);
  });

  test("parseCertNo rejects invalid input", () => {
    assert.equal(parseCertNo(""),           null);
    assert.equal(parseCertNo("0"),          null);
    assert.equal(parseCertNo("abc"),        null);
    assert.equal(parseCertNo("DIU-abc"),    null);
    assert.equal(parseCertNo(null),         null);
  });

  test("parseCertNo rejects unsafe integer", () => {
    assert.equal(parseCertNo("9".repeat(16)), null);
  });
});

// ─── maskStudentId ───────────────────────────────────────────────────────────
describe("maskStudentId", () => {
  test("masks last 4 chars, shows last 2", () => {
    assert.equal(maskStudentId("221-15-1234"), "221-15-**34");
  });
  test("short IDs pass through unchanged", () => {
    assert.equal(maskStudentId("123"), "123");
  });
  test("null/undefined safe", () => {
    assert.equal(maskStudentId(null), "");
    assert.equal(maskStudentId(undefined), "");
  });
});

// ─── majorText ───────────────────────────────────────────────────────────────
describe("majorText", () => {
  test("MAJOR with area", () => assert.equal(majorText("MAJOR", "Data Science"), "Major in Data Science"));
  test("MAJOR without area", () => assert.equal(majorText("MAJOR", ""), "Major"));
  test("NON_MAJOR", () => assert.equal(majorText("NON_MAJOR", ""), "Non-Major"));
});

// ─── emailDomainAllowed ───────────────────────────────────────────────────────
describe("emailDomainAllowed", () => {
  test("diu.edu.bd is allowed", () => assert.equal(emailDomainAllowed("a@diu.edu.bd"), true));
  test("gmail.com is not allowed", () => assert.equal(emailDomainAllowed("a@gmail.com"), false));
  test("null/empty is not allowed", () => assert.equal(emailDomainAllowed(""), false));
});

// ─── Zod field schemas ───────────────────────────────────────────────────────
describe("fullName schema", () => {
  const parse = (v) => fullName.safeParse(v);
  test("valid name passes", () => assert.ok(parse("Mohammad Ali Rahman").success));
  test("too short fails", () => assert.ok(!parse("Jo").success));
  test("Bangla chars fail (English only)", () => assert.ok(!parse("আলী রহমান").success));
  test("leading digit fails", () => assert.ok(!parse("1Mohammad").success));
  test("trailing space trimmed and still valid", () => assert.ok(parse("Mohammad Ali  ").success));
});

describe("studentId schema", () => {
  const parse = (v) => studentId.safeParse(v);
  test("221-15-1234 passes", () => assert.ok(parse("221-15-1234").success));
  test("221-15-12345 passes (5-digit last segment)", () => assert.ok(parse("221-15-12345").success));
  test("no dashes fails", () => assert.ok(!parse("221151234").success));
  test("letters fail", () => assert.ok(!parse("abc-15-1234").success));
});

describe("cgpa schema", () => {
  const parse = (v) => cgpa.safeParse(v);
  test("3.75 passes", () => assert.ok(parse(3.75).success));
  test("4.00 passes", () => assert.ok(parse(4.00).success));
  test("2.00 passes (minimum)", () => assert.ok(parse(2.00).success));
  test("1.99 fails (below minimum)", () => assert.ok(!parse(1.99).success));
  test("4.01 fails (above max)", () => assert.ok(!parse(4.01).success));
  test("string '3.5' coerced", () => assert.ok(parse("3.5").success));
});

describe("applySchema (full)", () => {
  const valid = {
    full_name: "Test Student",
    student_id: "221-15-1234",
    department_code: "CSE",
    major_type: "NON_MAJOR",
    major_area: "",
    cgpa: 3.5,
  };
  test("valid payload passes", () => assert.ok(applySchema.safeParse(valid).success));
  test("MAJOR without major_area fails", () => {
    const r = applySchema.safeParse({ ...valid, major_type: "MAJOR", major_area: "" });
    assert.ok(!r.success);
  });
  test("MAJOR with major_area passes", () => {
    const r = applySchema.safeParse({ ...valid, major_type: "MAJOR", major_area: "Data Science" });
    assert.ok(r.success);
  });
  test("extra field fails (strict)", () => {
    const r = applySchema.safeParse({ ...valid, extra: "x" });
    assert.ok(!r.success);
  });
});

describe("revokeSchema", () => {
  test("valid reason passes", () => assert.ok(revokeSchema.safeParse({ reason: "Fraudulent document" }).success));
  test("too short reason fails", () => assert.ok(!revokeSchema.safeParse({ reason: "No" }).success));
  test("missing reason fails", () => assert.ok(!revokeSchema.safeParse({}).success));
});

describe("hashSchema", () => {
  const validHash = "0x" + "ab".repeat(32);
  test("valid 0x-prefixed 64-hex-char hash passes", () => assert.ok(hashSchema.safeParse({ hash: validHash }).success));
  test("without 0x prefix fails", () => assert.ok(!hashSchema.safeParse({ hash: "ab".repeat(32) }).success));
  test("too short fails", () => assert.ok(!hashSchema.safeParse({ hash: "0xabc" }).success));
});

describe("visibilitySchema", () => {
  test("true passes", () => assert.ok(visibilitySchema.safeParse({ visible: true }).success));
  test("false passes", () => assert.ok(visibilitySchema.safeParse({ visible: false }).success));
  test("string 'true' fails", () => assert.ok(!visibilitySchema.safeParse({ visible: "true" }).success));
});
