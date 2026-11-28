import bcrypt from "bcrypt";
import { pool } from "./pool.js";
import { todayInIst } from "../readings/schemas.js";

async function seed() {
    const email = "demo@sweety.example";
    const password = "SweetyDemo123!";

    const today = todayInIst();
    const monthStart = `${today.slice(0, 7)}-01`;
    const hash = await bcrypt.hash(password, 12);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        await client.query(
            `INSERT INTO users (name, email, password_hash)
             VALUES ('Demo User', $1, $2)
             ON CONFLICT (email) DO NOTHING`,
            [email, hash]
        );

        const { rows } = await client.query<{ id: string; password_hash: string }>(
            "SELECT id, password_hash FROM users WHERE email = $1 FOR UPDATE",
            [email]
        );
        const user = rows[0];

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            throw new Error("That email already belongs to an account with another password.");
        }

        const result = await client.query(
            `INSERT INTO readings (user_id, reading_date, slot, glucose_value)
             SELECT $1, samples.day, samples.slot, samples.value
             FROM (VALUES
                 ($2::date,     'morning',          98),
                 ($2::date,     'after_lunch',     132),
                 ($2::date - 1, 'morning',         101),
                 ($2::date - 1, 'after_breakfast', 124),
                 ($2::date - 1, 'after_lunch',     136),
                 ($2::date - 1, 'after_dinner',    118),
                 ($3::date - 7, 'morning',         103),
                 ($3::date - 1, 'after_dinner',    118)
             ) AS samples(day, slot, value)
             ON CONFLICT (user_id, reading_date, slot) DO NOTHING`,
            [user.id, today, monthStart]
        );

        const added = result.rowCount ?? 0;
        if (added > 0) {
            await client.query(
                "UPDATE users SET reports_version = reports_version + 1 WHERE id = $1",
                [user.id]
            );
        }

        await client.query("COMMIT");
        console.log(`Demo account ready. Added ${added} sample readings.`);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

seed()
    .catch((error: unknown) => {
        console.error("Seed failed.", error instanceof Error ? error.message : "Unknown error.");
        process.exitCode = 1;
    })
    .finally(() => pool.end());