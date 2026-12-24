import path from "node:path";

/** The four app repositories, side by side with platform/; build order: shared first, host last. */
export const REPOS = ["shared", "catalog", "orders", "host"];

/** Absolute folder of a sibling repository. */
export const repoPath = (repo) => path.resolve(import.meta.dirname, "..", "..", repo);