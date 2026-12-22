import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// In development Vite proxies the API; in production Caddy does (see Caddyfile).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: { environment: "jsdom" },
  server: {
    port: 5173,
    proxy: {
      // Keeps the Host header, as Caddy does: the API refuses changes whose Origin does not match it.
      "/api": { target: process.env.API_URL ?? "http://localhost:3000", changeOrigin: false },
    },
  },
});
