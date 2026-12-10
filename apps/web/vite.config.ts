import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development Vite proxies the API; in production Caddy does (see Caddyfile).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": process.env.API_URL ?? "http://localhost:3000" },
  },
});
