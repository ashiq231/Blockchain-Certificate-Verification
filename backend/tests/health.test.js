/**
 * tests/health.test.js
 * Tests: GET /api/health
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// Set env before importing the app
process.env.NODE_ENV                  = "test";
process.env.SUPABASE_URL              = "https://test.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.test";
process.env.CHAIN_RPC_URL             = "http://localhost:8545";
process.env.CHAIN_ID                  = "31337";
process.env.ISSUER_PRIVATE_KEY        = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
process.env.CHAIN_AUTO_DEPLOY         = "false";
process.env.IPFS_MODE                 = "local";
process.env.PINATA_JWT                = "";

const { createApp } = await import("../src/app.js");
const app = createApp();

test("GET /api/health → 200 with ok:true and timestamp", async () => {
  const res = await request(app).get("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.ok(typeof res.body.time === "string", "time should be a string");
  assert.ok(!isNaN(Date.parse(res.body.time)), "time should be a valid ISO date");
});

test("Unknown endpoint → 404 NOT_FOUND", async () => {
  const res = await request(app).get("/api/does-not-exist");
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, "NOT_FOUND");
});

test("Security headers are present", async () => {
  const res = await request(app).get("/api/health");
  assert.ok(res.headers["x-content-type-options"], "x-content-type-options missing");
  assert.ok(res.headers["x-frame-options"] || res.headers["content-security-policy"], "framing protection missing");
});

test("X-Request-Id is returned", async () => {
  const res = await request(app).get("/api/health");
  assert.ok(res.headers["x-request-id"], "x-request-id header missing");
});

test("Oversized JSON body → 413", async () => {
  const big = "x".repeat(20_000);
  const res = await request(app)
    .post("/api/student/requests/new")
    .set("Content-Type", "application/json")
    .send(`{"data":"${big}"}`);
  assert.equal(res.status, 413);
});

test("Malformed JSON body → 400", async () => {
  const res = await request(app)
    .post("/api/student/requests/new")
    .set("Content-Type", "application/json")
    .send("{bad json");
  assert.equal(res.status, 400);
});
