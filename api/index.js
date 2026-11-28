// Vercel entry point: runs the Express API as one serverless function.
// Local development and Docker still start from backend/src/server.js.

const env = process.env;
env.NODE_ENV ||= "production";
// Only /tmp is writable on Vercel. It is temporary, so it is used purely as a cache.
env.DATA_DIR = "/tmp/certchain";
// A serverless function must never deploy contracts by itself.
env.CHAIN_AUTO_DEPLOY = "false";

// Allow the site's own Vercel addresses in addition to anything set by hand.
const own = [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_BRANCH_URL, env.VERCEL_URL]
  .filter(Boolean)
  .map((host) => `https://${host}`);
if (own.length) {
  env.CORS_ORIGINS = [env.CORS_ORIGINS, ...own].filter(Boolean).join(",");
  env.PUBLIC_SITE_URL ||= own[0]; // printed in certificate QR codes
}

// Imported after the settings above, because the config is read at import time.
const { createApp } = await import("../backend/src/app.js");

export default createApp();
