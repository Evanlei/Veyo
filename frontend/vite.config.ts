import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { "/api": process.env.VEYO_API_URL ?? "http://127.0.0.1:8000" },
  },
  build: { sourcemap: false },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
