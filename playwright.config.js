import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  webServer: {
    command: "python3 -m http.server 3717 --bind 127.0.0.1",
    url: "http://127.0.0.1:3717/docs/",
    stderr: "ignore",
  },
  use: {
    baseURL: "http://127.0.0.1:3717/docs/",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
});
