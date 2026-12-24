import { expect, test } from "@playwright/test";
import { COLOR_SCHEME_ATTRIBUTE } from "./support/colorScheme";
import { chooseRole, loginAs } from "./support/session";

const SCHEME_AT_DCL_KEY = "e2e.schemeAtDomContentLoaded";
const NO_SCHEME = "none";

test("15. the dark scheme persists across reloads and is applied before first paint", async ({
	page,
}) => {
	// Records the scheme on <html> when the document is parsed, before any CSS or React runs.
	await page.addInitScript(
		([attribute, key, none]) => {
			document.addEventListener("DOMContentLoaded", () => {
				sessionStorage.setItem(key, document.documentElement.getAttribute(attribute) ?? none);
			});
		},
		[COLOR_SCHEME_ATTRIBUTE, SCHEME_AT_DCL_KEY, NO_SCHEME] as const,
	);
	await loginAs(page, "operator");
	expect(await page.evaluate((key) => sessionStorage.getItem(key), SCHEME_AT_DCL_KEY)).toBe("light");

	await page.getByRole("button", { name: "Tema" }).click();
	await page.getByRole("menuitem", { name: "Escuro" }).click();
	await expect(page.locator("html")).toHaveAttribute(COLOR_SCHEME_ATTRIBUTE, "dark");

	await page.reload();

	expect(await page.evaluate((key) => sessionStorage.getItem(key), SCHEME_AT_DCL_KEY)).toBe("dark");
	await chooseRole(page, "operator");
	await expect(page.locator("html")).toHaveAttribute(COLOR_SCHEME_ATTRIBUTE, "dark");
	await page.getByRole("button", { name: "Tema" }).click();
	await expect(page.getByRole("menuitem", { name: "Escuro" })).toHaveAttribute("aria-current", "true");
});