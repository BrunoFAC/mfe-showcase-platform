// GitHub Pages layout (ADR-017): one site per app repository under /mfe-showcase-<app>/, all on the
// same origin. The deploy workflows set the same variables.

/** Prefix of the GitHub Pages site (and repository) of every app. */
export const PAGES_SITE_PREFIX = "mfe-showcase-";

/** Origin every GitHub Pages site is served from. */
export const PAGES_SITE_ORIGIN = "https://brunofac.github.io";

/** Path an app is published under: /mfe-showcase-<app>/. */
export const pagesBasePath = (app) => `/${PAGES_SITE_PREFIX}${app}/`;

/** Build variables of an app for the GitHub Pages layout (mock API on, remotes on their own sites). */
export const pagesBuildEnv = (app) => ({
	PUBLIC_API_MOCKS: "true",
	PUBLIC_BASE_PATH: pagesBasePath(app),
	PUBLIC_CATALOG_REMOTE_URL: pagesBasePath("catalog"),
	PUBLIC_ORDERS_REMOTE_URL: pagesBasePath("orders"),
	PUBLIC_SHARED_REMOTE_URL: pagesBasePath("shared"),
	PUBLIC_SITE_URL: `${PAGES_SITE_ORIGIN}${pagesBasePath(app)}`,
});