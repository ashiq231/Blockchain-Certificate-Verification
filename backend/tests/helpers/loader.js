/**
 * tests/helpers/loader.js
 *
 * ESM loader entry point for the test suite.  Registers customization hooks
 * that intercept imports of heavy modules (blockchain, Supabase, IPFS, PDF)
 * and replace them with lightweight in-memory stubs.
 *
 * Registered via:  node --import ./tests/helpers/loader.js --test tests/*.test.js
 *
 * Node.js v22 runs customization hooks in a separate worker thread.
 * The actual resolve/load hooks live in hooks.js and generate inline ESM
 * source that runs in the main thread — so globalThis is shared with tests.
 */

import { register } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../src",
);

register("./hooks.js", import.meta.url, { data: { root } });
