// Puts the built admin panel inside the website output, so it is served at /superadmin/.
import fs from "node:fs";

const from = "admin-panel/dist";
const to = "frontend/dist/superadmin";
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log(`Copied ${from} -> ${to}`);
