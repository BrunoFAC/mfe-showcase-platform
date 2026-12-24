import type { Page } from "@playwright/test";

/** The host's CSP <meta> (ADR-019). */
export const CSP_META_SELECTOR = 'meta[http-equiv="Content-Security-Policy"]';
const VIOLATIONS_KEY = "__e2eCspViolations";
const CSP_CONSOLE_PATTERN = /Content Security Policy/i;

/**
 * Starts collecting CSP violations before the first document loads: `securitypolicyviolation` events
 * of the current document plus every console report (they survive reloads). Returns the reader.
 */
export const collectCspViolations = async (page: Page) => {
	const consoleReports: string[] = [];
	page.on("console", (message) => {
		if (CSP_CONSOLE_PATTERN.test(message.text())) consoleReports.push(message.text());
	});
	await page.addInitScript((key) => {
		const reports: string[] = [];
		Object.defineProperty(window, key, { value: reports });
		document.addEventListener("securitypolicyviolation", (event) => {
			reports.push(
				`${event.effectiveDirective} ${event.blockedURI} ${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`,
			);
		});
	}, VIOLATIONS_KEY);

	return async () => {
		const events = await page.evaluate((key) => {
			const value: unknown = Reflect.get(window, key);
			return Array.isArray(value) ? value.map(String) : [];
		}, VIOLATIONS_KEY);
		return [...consoleReports, ...events];
	};
};