import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served under /superadmin/ behind the gateway.
export default defineConfig({
  base: "/superadmin/",
  plugins: [react()],
  server: { port: 5174, proxy: { "/api": "http://localhost:4000" } },
  build: { sourcemap: false, outDir: "dist" },
});
