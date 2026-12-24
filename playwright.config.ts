import { defineConfig, devices } from "@playwright/test";

/* Recorre la app como la usaría la gente, contra una base local (npx supabase start). */
const web = process.env.WEB ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "pruebas/web",
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: web,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    launchOptions: process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-proxy-server"] } : {},
  },
  projects: [
    { name: "preparar", testMatch: "preparar.ts" },
    { name: "computadora", dependencies: ["preparar"], use: { viewport: { width: 1280, height: 800 } } },
    { name: "teléfono", dependencies: ["preparar"], use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: "npm run start -- -H 127.0.0.1", url: `${web}/ingresar`, reuseExistingServer: true },
});
