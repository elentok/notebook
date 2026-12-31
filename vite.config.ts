import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [react()],
  // The Playwright files in e2e/ are not Vitest tests.
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/layout/loadTestFonts.ts"],
  },
})
