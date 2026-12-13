// File adapters stay in Node; desktop WebViews import the platform-neutral core.
export * from "./fingerprintDatabaseCore.js";
import { FingerprintDatabase } from "./fingerprintDatabaseCore.js";

export async function loadFingerprintDatabaseFile(path: string): Promise<FingerprintDatabase> {
  const { readFile } = await import("node:fs/promises");
  return FingerprintDatabase.import(await readFile(path, "utf8"));
}

export async function saveFingerprintDatabaseFile(database: FingerprintDatabase, path: string): Promise<void> {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(path, database.export(), "utf8");
}
