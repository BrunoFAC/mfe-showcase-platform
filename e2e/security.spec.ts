import { expect, test } from "@playwright/test";
import { loginAs } from "./support/session";

const NOT_FOUND_TEST_ID = "not-found";

test("11. an unknown route under a loaded boundary shows the 404, with a way home", async ({
	page,
}) => {
	await loginAs(page, "operator", "/catalog/does-not-exist");

	await expect(page.getByTestId(NOT_FOUND_TEST_ID)).toBeVisible();
	await expect(page).toHaveURL(/\/catalog\/does-not-exist$/);

	await page.getByRole("button", { name: "Voltar ao início" }).click();
	await expect(page).toHaveURL(/\/catalog$/);
	await expect(page.getByRole("heading", { level: 1, name: "Produtos" })).toBeVisible();
});

test("12. a viewer deep-linking a create screen lands on the catalog", async ({ page }) => {
	await loginAs(page, "viewer", "/catalog/product-create");

	await expect(page).toHaveURL(/\/catalog$/);
	await expect(page.getByRole("heading", { level: 1, name: "Produtos" })).toBeVisible();
});

test("13. another employee's order shows the 404 without its data", async ({ page }) => {
	await loginAs(page, "operator", "/orders/order-detail?orderId=1011");

	await expect(page.getByTestId(NOT_FOUND_TEST_ID)).toBeVisible();
	await expect(page.getByText("Beatriz Carvalho")).toHaveCount(0);
});

test("14. an invalid product id shows the 404", async ({ page }) => {
	await loginAs(page, "operator", "/catalog/product-detail?productId=abc");

	await expect(page.getByTestId(NOT_FOUND_TEST_ID)).toBeVisible();
});