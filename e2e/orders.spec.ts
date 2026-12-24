import { expect, test } from "@playwright/test";
import { loginAs } from "./support/session";

test("4. creates an order from a product detail (cross-remote) and opens it", async ({ page }) => {
	await loginAs(page, "operator");

	await page.getByRole("button", { name: "Ver Wireless Keyboard" }).click();
	await page.getByRole("button", { name: "Criar encomenda" }).click();
	await expect(page).toHaveURL(/\/orders\/order-create\?productId=1$/);
	await expect(page.getByRole("heading", { name: "Wireless Keyboard" })).toBeVisible();

	await page.getByRole("textbox", { name: "Cliente" }).fill("Cliente E2E");
	await page.getByRole("textbox", { name: "Quantidade" }).fill("2");
	await page.getByRole("button", { name: "Criar encomenda" }).click();

	await expect(page).toHaveURL(/\/orders\/order-detail\?orderId=1013$/);
	await expect(page.getByRole("heading", { name: "#1013" })).toBeVisible();
});

test("5. changes an order status and the status tag updates", async ({ page }) => {
	await loginAs(page, "operator", "/orders/order-detail?orderId=1004");
	await expect(page.getByRole("heading", { name: "#1004" })).toBeVisible();

	await page.getByRole("textbox", { name: "Novo estado" }).click();
	await page.getByRole("option", { name: "Confirmada" }).click();
	await page.getByRole("button", { name: "Atualizar estado" }).click();

	await expect(page.getByTestId("order-status")).toHaveText("Confirmada");
});

test("9. with orders down, /orders shows the unavailable screen and the catalog keeps working", async ({
	page,
}) => {
	await page.context().route("**/mfe/orders/**", (route) => route.abort());
	await loginAs(page, "operator", "/orders");

	await expect(page.getByText("Módulo indisponível")).toBeVisible();
	await page.getByRole("link", { name: "Lista de produtos" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Produtos" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Lista de encomendas" })).toHaveCount(0);
});