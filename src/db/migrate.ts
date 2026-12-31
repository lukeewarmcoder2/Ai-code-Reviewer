import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { closeDb, getDb } from "./index.js";

// ─── Resolve migrations folder (works from both src/db/ and dist/src/db/) ────

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const CANDIDATES = [
    resolve(__dirname, "..", "..", "drizzle"),
    resolve(__dirname, "..", "..", "..", "drizzle"),
    resolve(process.cwd(), "drizzle"),
];

export function resolveMigrationsFolder(): string {
    return CANDIDATES.find((dir) => existsSync(dir)) ?? CANDIDATES[0];
}

export function runMigrations(): void {
    const db = getDb();
    const migrationsFolder = resolveMigrationsFolder();
    migrate(db, { migrationsFolder });
    closeDb();
}

const isMainModule =
    typeof process !== "undefined" &&
    Boolean(process.argv[1]) &&
    (process.argv[1].endsWith("migrate.ts") || process.argv[1].endsWith("migrate.js"));

if (isMainModule) {
    try {
        const folder = resolveMigrationsFolder();
        runMigrations();
        console.log(`✅ Migrations applied from ${folder}`);
    } catch (err) {
        console.error("❌ Migration failed:", err instanceof Error ? err.message : String(err));
        process.exit(1);
    }
}
