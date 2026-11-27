import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { listQuery, readingBody, rejectFutureDate, slotLabels, slots } from "./schemas.js";

export const readingsRouter = Router();
readingsRouter.use(requireAuth);

const columns = `id, reading_date::text AS date, slot, glucose_value AS value,
                created_at AS "createdAt", updated_at AS "updatedAt"`;

readingsRouter.get("/", async (req, res) => {
    const { date } = listQuery.parse(req.query);
    rejectFutureDate(date);

    const { rows } = await pool.query(
        `SELECT ${columns} FROM readings
         WHERE user_id = $1 AND ($2::date IS NULL OR reading_date = $2::date)
         ORDER BY reading_date DESC, array_position($3::text[], slot), id`,
        [res.locals.user.id, date, slots]
    );

    res.json({ data: rows });
});

readingsRouter.post("/", async (req, res) => {
    const { date, slot, value } = readingBody.parse(req.body);
    rejectFutureDate(date);

    const userId = res.locals.user.id;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const { rows } = await client.query(
            `INSERT INTO readings (user_id, reading_date, slot, glucose_value)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (user_id, reading_date, slot) DO NOTHING
             RETURNING ${columns}`,
            [userId, date, slot, value]
        );

        if (!rows[0]) {
            const article = slot === "morning" ? "a" : "an";
            throw new AppError(
                409,
                "DUPLICATE_SLOT",
                `You already have ${article} ${slotLabels[slot]} reading for this date.`
            );
        }

        await client.query(
            "UPDATE users SET reports_version = reports_version + 1 WHERE id = $1",
            [userId]
        );
        await client.query("COMMIT");
        res.status(201).json({ data: rows[0] });
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
});