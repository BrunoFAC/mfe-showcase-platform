import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { COLOR_SCHEME_STORAGE_KEY } from "../e2e/support/colorScheme";
import { chooseRole } from "../e2e/support/session";

const CAPTURE_VARIABLE = "CAPTURE_SCREENSHOT";
const WORKSPACE = path.resolve(import.meta.dirname, "..", "..");
const SCREENSHOT_DIR = "docs";
/** Light and dark screenshots; the READMEs pick one with <picture> and prefers-color-scheme. */
const SHOTS = [
	["light", "screenshot.png"],
	["dark", "screenshot-dark.png"],
] as const;
/** Every repository README shows the same screenshots of the live demo. */
const REPOS = ["platform", "shared", "catalog", "orders", "host"];
const VIEWPORT = { height: 800, width: 1280 };
const PRODUCT_NAME = "Wireless Keyboard";

const screenshotDir = (repo: string) => path.join(WORKSPACE, repo, SCREENSHOT_DIR);

for (const [scheme, file] of SHOTS) {
	test(`showcase screenshot for the repository READMEs (${scheme})`, async ({ page }) => {
		test.skip(!process.env[CAPTURE_VARIABLE], `set ${CAPTURE_VARIABLE}=1 to refresh docs/${file}`);
		await page.addInitScript(
			([key, value]) => localStorage.setItem(key, value),
			[COLOR_SCHEME_STORAGE_KEY, scheme] as const,
		);
		await page.setViewportSize(VIEWPORT);
		await page.goto("");
		await chooseRole(page, "operator");
		await expect(page.getByRole("cell", { exact: true, name: PRODUCT_NAME })).toBeVisible();

		const source = path.join(screenshotDir("platform"), file);
		mkdirSync(screenshotDir("platform"), { recursive: true });
		await page.screenshot({ path: source });
		for (const repo of REPOS.filter((name) => name !== "platform")) {
			mkdirSync(screenshotDir(repo), { recursive: true });
			copyFileSync(source, path.join(screenshotDir(repo), file));
		}
	});
}