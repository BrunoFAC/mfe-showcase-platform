import { defineConfig, devices } from "@playwright/test";

// Smoke of the GitHub Pages layout (ADR-017): `npm run e2e:pages` builds every app under
// /mfe-showcase-<app>/ and serves them on one origin with the Pages 404.html fallback.
const PAGES_PREVIEW_URL = "http://127.0.0.1:8081";
const HOST_SITE_PATH = "/mfe-showcase-host/";
const HOST_SITE_URL = `${PAGES_PREVIEW_URL}${HOST_SITE_PATH}`;
const TEST_TIMEOUT_MS = 60_000;
const SERVER_TIMEOUT_MS = 30_000;

export default defineConfig({
	fullyParallel: false,
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	reporter: "list",
	retries: 0,
	testDir: "./e2e-pages",
	timeout: TEST_TIMEOUT_MS,
	// Relative goto() paths resolve under the host site, like links on brunofac.github.io.
	use: { baseURL: HOST_SITE_URL, locale: "pt-PT", trace: "retain-on-failure" },
	webServer: {
		command: "node preview/server.mjs --pages",
		reuseExistingServer: false,
		timeout: SERVER_TIMEOUT_MS,
		url: HOST_SITE_URL,
	},
	workers: 1,
});