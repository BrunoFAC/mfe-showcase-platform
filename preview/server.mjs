// DECISION: no container image (user decision, ADR-014); this Node server replaces nginx as the
// only preview, locally and in Playwright. Production = any static server with the docs/README.md §27.3 rules.
// Single-origin preview of the four builds, cache and security headers of the production topology (§27):
// - default layout: host at /, remotes under /mfe/<app>/, SPA fallback (index.html) for host routes;
// - `--pages`: the GitHub Pages layout (ADR-017), every app under /mfe-showcase-<app>/, unknown host
//   paths answered with host/dist/404.html and status 404, exactly like GitHub Pages.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { PAGES_SITE_PREFIX } from "../scripts/pagesLayout.mjs";

const PAGES_FLAG = "--pages";
const isPagesLayout = process.argv.includes(PAGES_FLAG);
const DEFAULT_PORT = 8080;
const DEFAULT_PAGES_PORT = 8081;
const PORT = Number(process.env.PREVIEW_PORT ?? (isPagesLayout ? DEFAULT_PAGES_PORT : DEFAULT_PORT));
const HOST = "127.0.0.1";
const WORKSPACE = path.resolve(import.meta.dirname, "..", "..");
const HOST_APP = "host";
const HOST_DIST = path.join(WORKSPACE, HOST_APP, "dist");
const REMOTES = new Set(["shared", "catalog", "orders"]);
const PAGES_APPS = new Set([HOST_APP, ...REMOTES]);
const REMOTE_PREFIX = "/mfe/";
const PAGES_PREFIX = `/${PAGES_SITE_PREFIX}`;
const INDEX_FILE = "index.html";
const PAGES_FALLBACK_FILE = "404.html";
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const NO_CACHE = "no-cache";
const IMMUTABLE = "public, max-age=31536000, immutable";
const NO_CACHE_FILES = new Set(["index.html", "manifest.json", "mf-manifest.json", "mockServiceWorker.js", "colorScheme.js"]);
const IMMUTABLE_EXTENSIONS = new Set([".js", ".css", ".woff2", ".png", ".svg"]);
const MIME_TYPES = {
	".css": "text/css; charset=utf-8",
	".html": "text/html; charset=utf-8",
	".ico": "image/x-icon",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".map": "application/json; charset=utf-8",
	".png": "image/png",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
	".zip": "application/zip",
};
const SECURITY_HEADERS = {
	"Content-Security-Policy":
		"base-uri 'self'; connect-src 'self'; default-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self'",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"X-Content-Type-Options": "nosniff",
};

/** Pages layout: /mfe-showcase-<app>/… → <app>/dist/…; only the host gets the 404.html fallback. */
const resolvePagesTarget = (urlPath) => {
	if (!urlPath.startsWith(PAGES_PREFIX)) return null;
	const [app = "", ...rest] = urlPath.slice(PAGES_PREFIX.length).split("/");
	if (!PAGES_APPS.has(app)) return null;
	const root = path.join(WORKSPACE, app, "dist");
	return { file: path.join(root, ...rest), isSpa: app === HOST_APP, root };
};

/** Maps a URL path to a file inside the right dist folder; null when it escapes it or is unknown. */
const resolveTarget = (urlPath) => {
	if (isPagesLayout) return resolvePagesTarget(urlPath);
	if (urlPath.startsWith(REMOTE_PREFIX)) {
		const [remote = "", ...rest] = urlPath.slice(REMOTE_PREFIX.length).split("/");
		if (!REMOTES.has(remote)) return null;
		const root = path.join(WORKSPACE, remote, "dist");
		return { file: path.join(root, ...rest), isSpa: false, root };
	}
	return { file: path.join(HOST_DIST, urlPath), isSpa: true, root: HOST_DIST };
};

const isFile = (file) => existsSync(file) && statSync(file).isFile();
const isDirectory = (file) => existsSync(file) && statSync(file).isDirectory();

const cacheControlOf = (file) => {
	if (NO_CACHE_FILES.has(path.basename(file))) return NO_CACHE;
	return IMMUTABLE_EXTENSIONS.has(path.extname(file)) ? IMMUTABLE : NO_CACHE;
};

const send = (response, file, status = HTTP_OK) => {
	response.writeHead(status, {
		...SECURITY_HEADERS,
		"Cache-Control": cacheControlOf(file),
		"Content-Type": MIME_TYPES[path.extname(file)] ?? "application/octet-stream",
	});
	createReadStream(file).pipe(response);
};

const notFound = (response) => {
	response.writeHead(HTTP_NOT_FOUND, { ...SECURITY_HEADERS, "Content-Type": "text/plain" });
	response.end("Not found");
};

const server = createServer((request, response) => {
	const urlPath = decodeURIComponent(new URL(request.url ?? "/", "http://preview").pathname);
	const target = resolveTarget(urlPath);
	if (!target || !path.resolve(target.file).startsWith(target.root)) return notFound(response);

	// A folder URL (/mfe-showcase-host/) serves its index.html, like GitHub Pages.
	const file = isDirectory(target.file) ? path.join(target.file, INDEX_FILE) : target.file;
	if (isFile(file)) return send(response, file);

	// SPA fallback (F5 on any host route); missing assets stay 404.
	const isAsset = IMMUTABLE_EXTENSIONS.has(path.extname(target.file));
	if (target.isSpa && !isAsset) {
		return isPagesLayout
			? send(response, path.join(HOST_DIST, PAGES_FALLBACK_FILE), HTTP_NOT_FOUND)
			: send(response, path.join(HOST_DIST, INDEX_FILE));
	}
	return notFound(response);
});

server.listen(PORT, HOST, () => {
	const layout = isPagesLayout
		? `GitHub Pages layout: apps under ${PAGES_PREFIX}<app>/`
		: `host at /, remotes under ${REMOTE_PREFIX}<app>/`;
	console.log(`Preview: http://${HOST}:${PORT} (${layout})`);
});