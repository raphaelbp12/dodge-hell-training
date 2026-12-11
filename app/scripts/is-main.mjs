import { fileURLToPath } from "node:url";

/** True when the module at `metaUrl` is the process entry point rather than an import. */
export const isMain = (metaUrl) => process.argv[1] === fileURLToPath(metaUrl);
