// Fails when a Module Federation singleton is missing, not pinned exactly, or pinned to different
// versions across the four repos (ADR-008). No dependencies: plain Node.
import { readFileSync } from "node:fs";
import path from "node:path";
import { REPOS, repoPath } from "./repos.mjs";

const SINGLETONS = [
	"react",
	"react-dom",
	"react-router",
	"zustand",
	"@tanstack/react-query",
	"i18next",
	"react-i18next",
	"@mantine/core",
	"@mantine/hooks",
	"@mantine/notifications",
	"msw",
];
const EXACT_VERSION = /^\d+\.\d+\.\d+(-[\w.]+)?$/;

const dependenciesOf = (repo) =>
	JSON.parse(readFileSync(path.join(repoPath(repo), "package.json"), "utf8")).dependencies ?? {};

const pins = Object.fromEntries(REPOS.map((repo) => [repo, dependenciesOf(repo)]));
const problems = [];

for (const name of SINGLETONS) {
	const versions = REPOS.map((repo) => pins[repo][name]);
	REPOS.forEach((repo, index) => {
		const version = versions[index];
		if (!version) problems.push(`${name}: missing in ${repo}`);
		else if (!EXACT_VERSION.test(version)) problems.push(`${name}: "${version}" in ${repo} is not exact`);
	});
	if (new Set(versions).size > 1) {
		problems.push(`${name}: ${REPOS.map((repo, index) => `${repo}=${versions[index]}`).join(", ")}`);
	}
}

if (problems.length > 0) {
	console.error(`✖ Singleton versions drift:\n  ${problems.join("\n  ")}`);
	process.exit(1);
}
console.log(`✔ ${SINGLETONS.length} singletons pinned to the same exact versions in ${REPOS.join(", ")}`);