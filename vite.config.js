import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Las llamadas a /api van al servidor de Stripe (server/index.js)
    proxy: { "/api": "http://localhost:4242" },
  },
});
