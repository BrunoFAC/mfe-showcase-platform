import { expect, type Page, test } from "@playwright/test";
import { CSP_META_SELECTOR, collectCspViolations } from "./support/csp";
import { loginAs } from "./support/session";

const SCREENS = [
	{ path: "/catalog/product-detail?productId=1", ready: (page: Page) => page.getByRole("heading", { name: "Wireless Keyboard" }) },
	{ path: "/catalog/product-edit?productId=1", ready: (page: Page) => page.getByRole("textbox", { name: "Nome" }) },
	{ path: "/orders", ready: (page: Page) => page.getByText("#1010").first() },
	{ path: "/orders/order-detail?orderId=1001", ready: (page: Page) => page.getByText("Histórico de estados") },
];

/** Client-side navigation, so the in-memory mock session survives. */
const navigate = (page: Page, path: string) =>
	page.evaluate((url) => {
		history.pushState({}, "", url);
		dispatchEvent(new PopStateEvent("popstate"));
	}, path);

test("18. the host page carries the CSP meta and the app runs without CSP violations", async ({ page }) => {
	const cspViolations = await collectCspViolations(page);
	await loginAs(page, "operator");
	await expect(page.locator(CSP_META_SELECTOR)).toHaveAttribute("content", /default-src 'self'/);
	await expect(page.getByRole("cell", { exact: true, name: "Wireless Keyboard" })).toBeVisible();

	for (const screen of SCREENS) {
		await navigate(page, screen.path);
		await expect(screen.ready(page)).toBeVisible();
	}
	await page.getByRole("button", { name: "Tema" }).click();
	await expect(page.getByRole("menu")).toBeVisible();

	expect(await cspViolations()).toEqual([]);
});