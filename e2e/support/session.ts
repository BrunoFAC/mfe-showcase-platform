import { expect, type Page } from "@playwright/test";

export const ROLE_LABELS = {
	admin: "Administrador",
	operator: "Operador",
	viewer: "Leitor",
} as const;

export type RoleKey = keyof typeof ROLE_LABELS;

const ROLE_SELECTION_TITLE = "Selecionar perfil";
/** The host builds its router once every remote settled (10 s remote-load timeout, §10.2). */
const REMOTES_SETTLED_TIMEOUT_MS = 15_000;

/** Picks a role on the role selection screen and waits to be sent back. */
export const chooseRole = async (page: Page, role: RoleKey) => {
	await expect(page.getByRole("heading", { name: ROLE_SELECTION_TITLE })).toBeVisible({
		timeout: REMOTES_SETTLED_TIMEOUT_MS,
	});
	await page.getByRole("radio", { name: new RegExp(ROLE_LABELS[role]) }).check();
	await page.getByRole("button", { name: "Continuar" }).click();
	await expect(page.getByRole("heading", { name: ROLE_SELECTION_TITLE })).toBeHidden();
};

/** Opens a URL with a fresh mock session and chooses the role (the session lives in memory). */
export const loginAs = async (page: Page, role: RoleKey, path = "/") => {
	await page.goto(path);
	await chooseRole(page, role);
};