import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAs } from "./support/session";

const BLOCKING_IMPACTS = new Set(["serious", "critical"]);

const SCREENS = [
	{ heading: "Produtos", name: "product list", path: "/catalog", ready: "Wireless Keyboard" },
	{
		heading: "Detalhe do produto",
		name: "product detail",
		path: "/catalog/product-detail?productId=1",
		ready: "Wireless Keyboard",
	},
	{ heading: "Novo produto", name: "product form", path: "/catalog/product-create", ready: "Nome" },
];

for (const screen of SCREENS) {
	test(`10. ${screen.name} has no serious or critical axe violations`, async ({ page }) => {
		await loginAs(page, "operator", screen.path);
		await expect(page.getByRole("heading", { level: 1, name: screen.heading })).toBeVisible();
		await expect(page.getByText(screen.ready).first()).toBeVisible();

		const results = await new AxeBuilder({ page }).analyze();
		const blocking = results.violations
			.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""))
			.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`);

		expect(blocking).toEqual([]);
	});
}