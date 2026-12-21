import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Icon cache name for the service worker (docs/tech/frontend.md FE-20): one per build, so changed art arrives.
const ICON_CACHE = `peachy-icons-${(process.env.WORKERS_CI_COMMIT_SHA ?? "dev").slice(0, 7)}`;

export default defineConfig({
  define: { __ICON_CACHE__: JSON.stringify(ICON_CACHE) },
  plugins: [react(), tailwindcss()],
  resolve: {
    // Shared request/response types live in the backend and are imported by the frontend.
    alias: { "@shared": path.resolve(import.meta.dirname, "../backend/src/shared") },
  },
  server: {
    port: 5173,
    // In development the API runs as a local Worker (npm run dev in backend).
    proxy: { "/api": "http://localhost:8787" },
  },
  build: {
    outDir: "dist",
    rollupOptions: {
      // Two entries: the game page, and the service worker, which must be served as /sw.js
      // (not hashed, and not inside /assets) so it can control the whole site.
      input: {
        main: path.resolve(import.meta.dirname, "index.html"),
        sw: path.resolve(import.meta.dirname, "src/sw/worker.ts"),
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === "sw" ? "sw.js" : "assets/[name]-[hash].js"),
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text", "html"],
      // Never lower these or exclude files to make coverage pass. Write the test.
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
