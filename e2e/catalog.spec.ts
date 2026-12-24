import { expect, test } from "@playwright/test";
import { chooseRole, loginAs } from "./support/session";

test("1. boots, selects the operator role and lands on the catalog", async ({ page }) => {
	await loginAs(page, "operator");

	await expect(page).toHaveURL(/\/catalog$/);
	await expect(page.getByRole("heading", { level: 1, name: "Produtos" })).toBeVisible();
});

test("2. filters, opens, edits and saves a product; the list reflects the change", async ({ page }) => {
	await loginAs(page, "operator");

	await page.getByRole("textbox", { name: "Pesquisar" }).fill("Desk");
	await page.getByRole("button", { name: "Filtrar" }).click();
	await page.getByRole("button", { name: "Ver Desk Lamp" }).click();
	await expect(page.getByRole("heading", { name: "Desk Lamp" })).toBeVisible();

	await page.getByRole("button", { name: "Editar" }).click();
	const name = page.getByRole("textbox", { name: "Nome" });
	await expect(name).toHaveValue("Desk Lamp");
	await name.fill("Desk Lamp LED");
	await page.getByRole("button", { name: "Guardar" }).click();

	await expect(page.getByText("Produto guardado")).toBeVisible();
	await expect(page.getByRole("heading", { name: "Desk Lamp LED" })).toBeVisible();
	await page.getByRole("button", { name: "Voltar à lista" }).click();
	await expect(page.getByRole("cell", { exact: true, name: "Desk Lamp LED" })).toBeVisible();
});

test("3. creates a product that then appears in the list", async ({ page }) => {
	await loginAs(page, "operator");

	await page.getByRole("button", { name: "Novo produto" }).click();
	await page.getByRole("textbox", { name: "Nome" }).fill("E2E Notebook");
	await page.getByRole("textbox", { name: "Categoria" }).click();
	await page.getByRole("option", { name: "Livros" }).click();
	await page.getByRole("textbox", { name: "Preço" }).fill("12");
	await page.getByRole("button", { name: "Guardar" }).click();

	await expect(page.getByRole("heading", { name: "E2E Notebook" })).toBeVisible();
	await page.getByRole("button", { name: "Voltar à lista" }).click();
	await page.getByRole("textbox", { name: "Pesquisar" }).fill("E2E");
	await page.getByRole("button", { name: "Filtrar" }).click();
	await expect(page.getByRole("cell", { exact: true, name: "E2E Notebook" })).toBeVisible();
});

test("6. a viewer sees no create, edit or delete actions", async ({ page }) => {
	await loginAs(page, "viewer");

	await expect(page.getByRole("heading", { level: 1, name: "Produtos" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Novo produto" })).toHaveCount(0);
	await page.getByRole("button", { name: "Ver Wireless Keyboard" }).click();
	await expect(page.getByRole("heading", { name: "Wireless Keyboard" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Editar" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Eliminar" })).toHaveCount(0);
});

test("7. deep link and reload (F5) on a product detail", async ({ page }) => {
	await loginAs(page, "operator", "/catalog/product-detail?productId=1");
	await expect(page.getByRole("heading", { name: "Wireless Keyboard" })).toBeVisible();

	await page.reload();
	await chooseRole(page, "operator");

	await expect(page).toHaveURL(/\/catalog\/product-detail\?productId=1$/);
	await expect(page.getByRole("heading", { name: "Wireless Keyboard" })).toBeVisible();
});

test("8. a forced service error shows the error toast with the correlation id", async ({ page }) => {
	await loginAs(page, "operator", "/catalog?mockError=RetrieveProducts");

	await expect(page.getByText(/ID de correlação: /)).toBeVisible();
});