/**
 * Deletes the env files that cdk-nextjs copies into the Lambda package.
 * Runs right after `next build`, before the package is zipped.
 */

import { existsSync, readdirSync, rmSync } from "node:fs";
import { basename, join, sep } from "node:path";

// ! Internal layout of cdk-nextjs: check it again when upgrading the pinned version
const stagingDirectory = join(import.meta.dirname, "..", ".next", "cdk-nextjs-adapter");

// ! Fail the build rather than upload secrets if the layout has changed
if (!existsSync(stagingDirectory)) {
  throw new Error(`cdk-nextjs staging directory not found: ${stagingDirectory}`);
}

// * Dependencies are skipped: only the app's own env files are secret
const envFiles = readdirSync(stagingDirectory, { recursive: true, encoding: "utf8" }).filter(
  (file) => basename(file).startsWith(".env") && !file.split(sep).includes("node_modules")
);

// * cdk-nextjs copies .env whenever it exists, so finding none also means the layout changed
if (envFiles.length === 0 && existsSync(join(import.meta.dirname, "..", ".env"))) {
  throw new Error("No staged env file found: confirm that the package holds no secrets");
}

envFiles.forEach((file) => rmSync(join(stagingDirectory, file)));
console.log(`Removed ${envFiles.length} env file(s) from the Lambda package`);
