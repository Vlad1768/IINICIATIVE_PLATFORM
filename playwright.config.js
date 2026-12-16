import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4371";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL,
    browserName: "chromium",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4371",
    env: { ASTRO_PREVIEW_BACKGROUND: "0" },
    url: baseURL,
  },
});
