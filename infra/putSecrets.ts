/**
 * Creates or updates the Secrets Manager secret from the local .env file.
 * Values are never printed. Set AWS_DATABASE_URL to give Lambda its own database URL.
 */

import "dotenv/config";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SECRET_KEYS, SECRET_NAME } from "./secretKeys";

const REGION = "ap-northeast-1";

const values = Object.fromEntries(
  SECRET_KEYS.map((key) => {
    const value = (key === "DATABASE_URL" && process.env.AWS_DATABASE_URL) || process.env[key];
    if (!value) throw new Error(`${key} is not set in .env`);
    return [key, value];
  })
);

// ! Lambda opens many short-lived connections, which exhausts Supabase's session pooler
if (new URL(values.DATABASE_URL).port === "5432") {
  console.warn("DATABASE_URL uses port 5432. Set AWS_DATABASE_URL to the transaction pooler (port 6543).");
}

const aws = (...args: string[]) => execFileSync("aws", [...args, "--region", REGION], { stdio: "pipe" });

const secretExists = () => {
  try {
    aws("secretsmanager", "describe-secret", "--secret-id", SECRET_NAME);
    return true;
  } catch (error) {
    if (String((error as { stderr?: Buffer }).stderr).includes("ResourceNotFoundException")) return false;
    throw error;
  }
};

// ! Passed as a private temporary file so the values do not show up in the process list
const directory = mkdtempSync(join(tmpdir(), "my-logbook-"));
const file = join(directory, "secret.json");

try {
  writeFileSync(file, JSON.stringify(values), { mode: 0o600 });

  if (secretExists()) {
    aws("secretsmanager", "put-secret-value", "--secret-id", SECRET_NAME, "--secret-string", `file://${file}`);
  } else {
    aws("secretsmanager", "create-secret", "--name", SECRET_NAME, "--secret-string", `file://${file}`);
  }

  console.log(`Saved ${SECRET_KEYS.length} values to ${SECRET_NAME}`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
