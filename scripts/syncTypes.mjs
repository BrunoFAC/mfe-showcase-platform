// Regenerates and distributes the Module Federation types (ADR-006): builds shared, copies its
// dist/@mf-types into the consumers, then builds catalog and orders and copies theirs into host.
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import path from "node:path";
import { repoPath } from "./repos.mjs";

const GENERATED_TYPES = path.join("dist", "@mf-types");
const isWindows = process.platform === "win32";
const STEPS = [
	{ consumers: ["catalog", "orders", "host"], remote: "shared" },
	{ consumers: ["host"], remote: "catalog" },
	{ consumers: ["host"], remote: "orders" },
];

const run = (repo, args) => {
	const result = spawnSync("npm", args, { cwd: repoPath(repo), shell: isWindows, stdio: "inherit" });
	if (result.status !== 0) process.exit(result.status ?? 1);
};

for (const { consumers, remote } of STEPS) {
	run(remote, ["run", "build"]);
	for (const consumer of consumers) {
		const target = path.join(repoPath(consumer), "@mf-types", remote);
		rmSync(target, { force: true, recursive: true });
		cpSync(path.join(repoPath(remote), GENERATED_TYPES), target, { recursive: true });
		console.log(`✔ ${consumer}/@mf-types/${remote}`);
	}
}