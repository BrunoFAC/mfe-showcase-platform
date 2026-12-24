import { defineConfig, devices } from "@playwright/test";

// MSW's service worker controls the page before the remotes load; this lets context.route() see
// the requests the worker makes, so E2E can simulate a remote that is down (scenario 9).
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = "1";

const PREVIEW_URL = "http://127.0.0.1:8080";
const TEST_TIMEOUT_MS = 60_000;
const SERVER_TIMEOUT_MS = 30_000;
const isCi = Boolean(process.env.CI);

/** E2E against the single-origin Node preview of the four builds (`npm run e2e` builds first). */
export default defineConfig({
	fullyParallel: false,
	projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
	reporter: "list",
	retries: isCi ? 1 : 0,
	testDir: "./e2e",
	timeout: TEST_TIMEOUT_MS,
	use: { baseURL: PREVIEW_URL, locale: "pt-PT", trace: "retain-on-failure" },
	webServer: {
		command: "node preview/server.mjs",
		reuseExistingServer: !isCi,
		timeout: SERVER_TIMEOUT_MS,
		url: PREVIEW_URL,
	},
	workers: 1,
});