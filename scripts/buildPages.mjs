// Builds the four apps with the GitHub Pages layout (each under /mfe-showcase-<app>/), in build order.
// Usage: node scripts/buildPages.mjs — then `npm run preview:pages` or `npm run e2e:pages`.
import { spawnSync } from "node:child_process";
import { pagesBuildEnv } from "./pagesLayout.mjs";
import { REPOS, repoPath } from "./repos.mjs";

const isWindows = process.platform === "win32";

for (const repo of REPOS) {
	console.log(`\n▶ ${repo}: npm run build (GitHub Pages layout)`);
	const result = spawnSync("npm", ["run", "build"], {
		cwd: repoPath(repo),
		env: { ...process.env, ...pagesBuildEnv(repo) },
		shell: isWindows,
		stdio: "inherit",
	});
	if (result.status !== 0) {
		console.error(`✖ ${repo}: npm run build exited with ${result.status}`);
		process.exit(result.status ?? 1);
	}
}
console.log(`\n✔ GitHub Pages build passed in ${REPOS.join(", ")}`);