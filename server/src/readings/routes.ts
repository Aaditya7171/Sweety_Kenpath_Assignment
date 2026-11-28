import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { readingsListQuery, readingBody, rejectFutureDate, slotLabels, slots, readingId } from "./schemas.js";
import { DatabaseError } from "pg";

export const readingsRouter = Router();
readingsRouter.use(requireAuth);

const columns = `id, reading_date::text AS date, slot, glucose_value AS value,
                created_at AS "createdAt", updated_at AS "updatedAt"`;

readingsRouter.get("/", async (req, res) => {
    const { date, page, limit } = readingsListQuery.parse(req.query);
    rejectFutureDate(date);

    const offset = (page - 1) * limit;
    const filter = "user_id = $1 AND ($2::date IS NULL OR reading_date = $2::date)";

    const { rows } = await pool.query(
        `SELECT
            (SELECT COUNT(*)::int FROM readings WHERE ${filter}) AS total,
            COALESCE((
                SELECT json_agg(page_rows)
                FROM (
                    SELECT ${columns}
                    FROM readings
                    WHERE ${filter}
                    ORDER BY reading_date DESC, array_position($3::text[], slot), id
                    LIMIT $4 OFFSET $5
                ) AS page_rows
            ), '[]'::json) AS data`,
        [res.locals.user.id, date ?? null, slots, limit, offset]
    );

    const { total, data } = rows[0];
    res.json({
        data,
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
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

readingsRouter.patch("/:id", async (req, res) => {
    const id = readingId.parse(req.params.id);
    const { date, slot, value } = readingBody.parse(req.body);
    rejectFutureDate(date);

    try {
        const { rows } = await pool.query(
            `WITH edited AS (
                UPDATE readings
                SET reading_date = $3, slot = $4, glucose_value = $5, updated_at = now()
                WHERE id = $1 AND user_id = $2
                RETURNING ${columns}
             )
             UPDATE users SET reports_version = reports_version + 1
             FROM edited WHERE users.id = $2
             RETURNING edited.*`,
            [id, res.locals.user.id, date, slot, value]
        );

        if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Reading not found.");
        res.json({ data: rows[0] });
    } catch (error) {
        if (error instanceof DatabaseError && error.code === "23505"
            && error.constraint === "readings_user_date_slot_unique") {
            const article = slot === "morning" ? "a" : "an";
            throw new AppError(
                409,
                "DUPLICATE_SLOT",
                `You already have ${article} ${slotLabels[slot]} reading for this date`
            );
        }
        throw error;
    }
});

readingsRouter.delete("/:id", async (req, res) => {
    const id = readingId.parse(req.params.id);

    const result = await pool.query(
        `WITH removed AS (
            DELETE FROM readings WHERE id = $1 AND user_id = $2
            RETURNING user_id
         )
         UPDATE users SET reports_version = reports_version + 1
         FROM removed WHERE users.id = removed.user_id`,
        [id, res.locals.user.id]
    );

    if (!result.rowCount) throw new AppError(404, "NOT_FOUND", "Reading not found.");
    res.status(204).end();
});