// Runs the same npm command in every app repo, in build order; stops at the first failure.
// Usage: node scripts/runAll.mjs run build | node scripts/runAll.mjs ci
import { spawnSync } from "node:child_process";
import { REPOS, repoPath } from "./repos.mjs";

const args = process.argv.slice(2);
const isWindows = process.platform === "win32";

for (const repo of REPOS) {
	console.log(`\n▶ ${repo}: npm ${args.join(" ")}`);
	const result = spawnSync("npm", args, { cwd: repoPath(repo), shell: isWindows, stdio: "inherit" });
	if (result.status !== 0) {
		console.error(`✖ ${repo}: npm ${args.join(" ")} exited with ${result.status}`);
		process.exit(result.status ?? 1);
	}
}
console.log(`\n✔ npm ${args.join(" ")} passed in ${REPOS.join(", ")}`);