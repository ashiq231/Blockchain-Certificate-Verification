// Loads and validates environment variables once at start-up.
// The process refuses to start when a required secret is missing.
import "dotenv/config";
import { z } from "zod";

const bool = (d) => z.enum(["true", "false", "1", "0"]).default(d).transform((v) => v === "true" || v === "1");
const list = (d) => z.string().default(d).transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean));

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().default(4000),
  TRUST_PROXY: z.coerce.number().int().default(1),
  LOG_LEVEL: z.string().default("info"),
  CORS_ORIGINS: list("http://localhost:8080,http://localhost:5173,http://localhost:5174"),
  PUBLIC_SITE_URL: z.string().url().default("http://localhost:8080"),

  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  ALLOWED_EMAIL_DOMAINS: list("diu.edu.bd"),

  IPFS_MODE: z.enum(["pinata", "local"]).default("pinata"),
  PINATA_JWT: z.string().optional().default(""),
  IPFS_GATEWAYS: list("https://gateway.pinata.cloud/ipfs/,https://ipfs.io/ipfs/,https://dweb.link/ipfs/"),

  CHAIN_RPC_URL: z.string().url(),
  CHAIN_ID: z.coerce.number().int(),
  CHAIN_NAME: z.string().default("Local Blockchain"),
  ISSUER_PRIVATE_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/, "ISSUER_PRIVATE_KEY must be a 0x-prefixed 32-byte hex key"),
  CONTRACT_ADDRESS: z.string().optional().default(""),
  CHAIN_AUTO_DEPLOY: bool("true"),
  EXPLORER_URL: z.string().optional().default(""),

  DATA_DIR: z.string().default("./data"),

  UNIVERSITY_NAME: z.string().default("Daffodil International University"),
  UNIVERSITY_SHORT: z.string().default("DIU"),
  UNIVERSITY_ADDRESS: z.string().default("Daffodil Smart City, Birulia, Savar, Dhaka-1216, Bangladesh"),
  CERT_PREFIX: z.string().default("DIU"),
  CERT_FOOTER_NOTE: z.string().default("This certificate is secured on the blockchain. Verify it by scanning the QR code or entering the Certificate ID."),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const i of parsed.error.issues) console.error(`  ${i.path.join(".")}: ${i.message}`);
  process.exit(1);
}
const env = parsed.data;
if (env.IPFS_MODE === "pinata" && !env.PINATA_JWT) {
  console.error("PINATA_JWT is required when IPFS_MODE=pinata");
  process.exit(1);
}

const HARDHAT_DEFAULT_DEV_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
if (env.CHAIN_ID !== 31337 && env.ISSUER_PRIVATE_KEY.toLowerCase() === HARDHAT_DEFAULT_DEV_KEY.toLowerCase()) {
  console.error(`CRITICAL SECURITY ERROR: Cannot use the well-known Hardhat/Anvil public test key on a real network (CHAIN_ID=${env.CHAIN_ID}). Provide a dedicated private wallet key in .env.`);
  process.exit(1);
}
export const config = Object.freeze(env);
export const isProd = env.NODE_ENV === "production";
