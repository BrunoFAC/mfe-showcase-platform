import { expect, test } from "@playwright/test";
import { CSP_META_SELECTOR, collectCspViolations } from "../e2e/support/csp";
import { chooseRole } from "../e2e/support/session";

const ROLE_SELECTION_TITLE = "Selecionar perfil";
const DEMO_NOTICE = /Demonstração: pode escolher qualquer perfil/;
const PRODUCTS_HEADING = "Produtos";
const PRODUCT_NAME = "Wireless Keyboard";
const PRODUCT_DETAIL_PATH = "catalog/product-detail?productId=1";
const HTTP_NOT_FOUND = 404;
const SITE_URL = "https://brunofac.github.io/mfe-showcase-host/";
/** The host builds its router once every remote settled (10 s remote-load timeout, §10.2). */
const REMOTES_SETTLED_TIMEOUT_MS = 15_000;

test("1. Pages layout: role selection, then the product list with mock data (MSW)", async ({
	page,
}) => {
	const cspViolations = await collectCspViolations(page);
	await page.goto("");

	await expect(page.getByRole("heading", { name: ROLE_SELECTION_TITLE })).toBeVisible({
		timeout: REMOTES_SETTLED_TIMEOUT_MS,
	});
	await expect(page.locator(CSP_META_SELECTOR)).toHaveAttribute("content", /default-src 'self'/);
	await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", SITE_URL);
	await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
		"content",
		`${SITE_URL}og-image.png`,
	);
	await expect(page.getByText(DEMO_NOTICE)).toBeVisible();
	await chooseRole(page, "operator");

	await expect(page).toHaveURL(/\/mfe-showcase-host\/catalog$/);
	await expect(page.getByRole("heading", { level: 1, name: PRODUCTS_HEADING })).toBeVisible();
	await expect(page.getByRole("cell", { exact: true, name: PRODUCT_NAME })).toBeVisible();
	expect(await cspViolations()).toEqual([]);
});

test("2. Pages layout: a product detail deep link boots through 404.html and survives a reload", async ({
	page,
}) => {
	const cspViolations = await collectCspViolations(page);
	const response = await page.goto(PRODUCT_DETAIL_PATH);
	expect(response?.status()).toBe(HTTP_NOT_FOUND);
	await chooseRole(page, "operator");

	await expect(page).toHaveURL(/\/mfe-showcase-host\/catalog\/product-detail\?productId=1$/);
	await expect(page.getByRole("heading", { name: PRODUCT_NAME })).toBeVisible();

	await page.reload();
	await chooseRole(page, "operator");

	await expect(page).toHaveURL(/\/mfe-showcase-host\/catalog\/product-detail\?productId=1$/);
	await expect(page.getByRole("heading", { name: PRODUCT_NAME })).toBeVisible();
	expect(await cspViolations()).toEqual([]);
});