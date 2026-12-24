// Starts the four dev servers (host :3000, catalog :3001, shared :3002, orders :3003) side by side.
import { spawn } from "node:child_process";
import { REPOS, repoPath } from "./repos.mjs";

const isWindows = process.platform === "win32";

const children = REPOS.map((repo) => {
	const child = spawn("npm", ["run", "dev"], { cwd: repoPath(repo), shell: isWindows });
	const prefix = (chunk) =>
		chunk
			.toString()
			.split("\n")
			.filter(Boolean)
			.map((line) => `[${repo}] ${line}`)
			.join("\n");
	child.stdout.on("data", (chunk) => console.log(prefix(chunk)));
	child.stderr.on("data", (chunk) => console.error(prefix(chunk)));
	return child;
});

const stopAll = () => {
	for (const child of children) child.kill();
	process.exit(0);
};

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);