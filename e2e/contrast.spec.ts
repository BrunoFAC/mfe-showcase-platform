import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { COLOR_SCHEME_ATTRIBUTE, COLOR_SCHEME_STORAGE_KEY } from "./support/colorScheme";
import { chooseRole } from "./support/session";

const SCHEMES = ["light", "dark"] as const;
const ROLE_SELECTION_TITLE = "Selecionar perfil";
/** The host builds its router once every remote settled (10 s remote-load timeout, §10.2). */
const REMOTES_SETTLED_TIMEOUT_MS = 15_000;
const THEME_MENU_LABEL = "Tema";
const FULLY_OPAQUE = "1";

type ContrastScreen = { name: string; path: string; ready: (page: Page) => Locator };

const SCREENS: ContrastScreen[] = [
	{
		name: "product list",
		path: "/catalog",
		ready: (page) => page.getByRole("cell", { exact: true, name: "Wireless Keyboard" }),
	},
	{
		name: "product detail",
		path: "/catalog/product-detail?productId=1",
		ready: (page) => page.getByRole("heading", { name: "Wireless Keyboard" }),
	},
	{
		name: "product edit",
		path: "/catalog/product-edit?productId=1",
		ready: (page) => page.getByRole("textbox", { name: "Nome" }),
	},
	{ name: "order list", path: "/orders", ready: (page) => page.getByText("#1010").first() },
	{
		name: "order detail",
		path: "/orders/order-detail?orderId=1001",
		ready: (page) => page.getByText("Histórico de estados"),
	},
];

/** Client-side navigation, so the in-memory mock session survives. */
const navigate = (page: Page, path: string) =>
	page.evaluate((url) => {
		history.pushState({}, "", url);
		dispatchEvent(new PopStateEvent("popstate"));
	}, path);

const contrastViolations = async (page: Page) => {
	const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
	return results.violations.flatMap((violation) =>
		violation.nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary ?? violation.help}`),
	);
};

for (const scheme of SCHEMES) {
	test(`16. no color-contrast violations in the ${scheme} scheme`, async ({ page }) => {
		await page.addInitScript(
			([key, value]) => localStorage.setItem(key, value),
			[COLOR_SCHEME_STORAGE_KEY, scheme] as const,
		);
		await page.goto("/");
		await expect(page.getByRole("heading", { name: ROLE_SELECTION_TITLE })).toBeVisible({
			timeout: REMOTES_SETTLED_TIMEOUT_MS,
		});
		await expect(page.locator("html")).toHaveAttribute(COLOR_SCHEME_ATTRIBUTE, scheme);

		const violations: Record<string, string[]> = {
			"role selection": await contrastViolations(page),
		};
		await chooseRole(page, "operator");
		for (const screen of SCREENS) {
			await navigate(page, screen.path);
			await expect(screen.ready(page)).toBeVisible();
			violations[screen.name] = await contrastViolations(page);
		}
		await page.getByRole("button", { name: THEME_MENU_LABEL }).click();
		// Measured once the 150 ms fade-in is over: mid-transition colors are not what the user reads.
		await expect(page.getByRole("menu")).toHaveCSS("opacity", FULLY_OPAQUE);
		violations["theme menu"] = await contrastViolations(page);
		await page.keyboard.press("Escape");

		expect(violations).toEqual(
			Object.fromEntries(Object.keys(violations).map((name) => [name, []])),
		);
	});
}