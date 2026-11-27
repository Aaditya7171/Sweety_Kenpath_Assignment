import { Cipheriv } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const migrationDir = fileURLToPath(new URL("../../migrations", import.meta.url));

async function migrate() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("db url is required");

    const files = (await readdir(migrationDir)).filter((file) => file.endsWith(".sql"));

    const client = new Client({ connectionString });
    await client.connect();

    try {
        await client.query("BEGIN");

        await client.query("SELECT pg_advisory_xact_lock(hashtext('sweety:migrations'))");

        await client.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations (
            version text PRIMARY KEY,
                 applied_at timestamptz NOT NULL DEFAULT now()
                 )
        `);

        const { rows } = await client.query<{ version: string }>("SELECT version from schema_migrations");

        const applied = new Set(rows.map((row) => row.version));

        const pending = files.filter((file) => !applied.has(file));

        for (const file of pending) {
            const sql = await readFile(join(migrationDir, file), "utf8");
            await client.query(sql);
            await client.query(
                "INSERT INTO schema_migrations (version) VALUES ($1)", [file]
            );
        }

        await client.query("COMMIT");
        console.log(pending.length ? `Applied ${pending.join(", ")}` : "db is up to date.");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        await client.end();
    }
}

migrate().catch((error: unknown) => {
    console.error("Migration failed.", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
});