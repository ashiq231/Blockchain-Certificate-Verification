// Writes robots.txt, sitemap.xml and security.txt for the configured site URL.
// Runs automatically before `vite build`.
import fs from "node:fs";
import path from "node:path";

const envFile = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
const fromFile = envFile.match(/^VITE_SITE_URL=(.*)$/m)?.[1]?.trim();
const site = (process.env.VITE_SITE_URL || fromFile || "http://localhost:8080").replace(/\/$/, "");
const host = new URL(site).host;
const pub = path.resolve("public");
const today = new Date().toISOString().slice(0, 10);

const pages = [["/", "weekly", "1.0"], ["/verify", "monthly", "0.9"], ["/register", "monthly", "0.7"], ["/login", "monthly", "0.6"],
  ["/contact", "yearly", "0.5"], ["/privacy", "yearly", "0.3"], ["/terms", "yearly", "0.3"]];

fs.writeFileSync(path.join(pub, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.map(([p, f, pr]) => `  <url><loc>${site}${p}</loc><lastmod>${today}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`).join("\n") +
  `\n</urlset>\n`);

fs.writeFileSync(path.join(pub, "robots.txt"),
  `User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /superadmin\nDisallow: /api/\nDisallow: /reset-password\n\nSitemap: ${site}/sitemap.xml\n`);

const expires = new Date(Date.now() + 365 * 864e5).toISOString();
fs.mkdirSync(path.join(pub, ".well-known"), { recursive: true });
fs.writeFileSync(path.join(pub, ".well-known", "security.txt"),
  `Contact: mailto:security@${host.split(":")[0]}\nExpires: ${expires}\nPreferred-Languages: en, bn\nCanonical: ${site}/.well-known/security.txt\nPolicy: ${site}/terms\n`);

console.log(`SEO files written for ${site}`);
