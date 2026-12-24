import { expect, test } from "@playwright/test";
import { COLOR_SCHEME_ATTRIBUTE, COLOR_SCHEME_STORAGE_KEY } from "./support/colorScheme";
import { contrastRatio, NON_TEXT_MIN_CONTRAST } from "./support/contrast";

const SCHEMES = ["light", "dark"] as const;
const ROLE_SELECTION_TITLE = "Selecionar perfil";
const UNCHECKED_RADIO = ".mantine-Radio-radio:not(:checked)";
const SURFACE = ".mantine-Card-root, .mantine-Paper-root";
/** The host builds its router once every remote settled (10 s remote-load timeout, §10.2). */
const REMOTES_SETTLED_TIMEOUT_MS = 15_000;

for (const scheme of SCHEMES) {
	test(`17. unchecked radio outlines reach 3:1 against the card in the ${scheme} scheme`, async ({
		page,
	}) => {
		await page.addInitScript(
			([key, value]) => localStorage.setItem(key, value),
			[COLOR_SCHEME_STORAGE_KEY, scheme] as const,
		);
		await page.goto("/");
		await expect(page.getByRole("heading", { name: ROLE_SELECTION_TITLE })).toBeVisible({
			timeout: REMOTES_SETTLED_TIMEOUT_MS,
		});
		await expect(page.locator("html")).toHaveAttribute(COLOR_SCHEME_ATTRIBUTE, scheme);

		const colors = await page
			.locator(UNCHECKED_RADIO)
			.first()
			.evaluate((radio, surfaceSelector) => {
				const surface = radio.closest(surfaceSelector) ?? document.body;
				return {
					border: getComputedStyle(radio).borderTopColor,
					surface: getComputedStyle(surface).backgroundColor,
				};
			}, SURFACE);

		expect(contrastRatio(colors.border, colors.surface)).toBeGreaterThanOrEqual(NON_TEXT_MIN_CONTRAST);
	});
}