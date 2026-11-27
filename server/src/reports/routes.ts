import { Router } from "express";
import { pool } from "../db/pool.js";
import { requireAuth } from "../middleware/auth.js";
import { listQuery, rejectFutureDate, slots, todayInIst } from "../readings/schemas.js";

export const reportsRouter = Router();

function getReportRanges(day: string) {
    const monthStart = day.slice(0, 7) + "-01";
    const lastDay = new Date(monthStart + "T00:00:00Z");
    lastDay.setUTCDate(0);

    const previousEnd = lastDay.toISOString().slice(0, 10);
    const previousStart = previousEnd.slice(0, 7) + "-01";
    return { monthStart, previousStart, previousEnd };
}

reportsRouter.get("/", requireAuth, async (req, res) => {
    const { date } = listQuery.parse(req.query);
    const selectedDate = date ?? todayInIst();
    rejectFutureDate(selectedDate);

    const { monthStart, previousStart, previousEnd } = getReportRanges(selectedDate);
    const userId = res.locals.user.id;
    const client = await pool.connect();

    async function summary(from: string, to: string) {
        const { rows } = await client.query(
            `SELECT MAX(glucose_value) AS highest,
                    MIN(glucose_value) AS lowest,
                    ROUND(AVG(glucose_value), 1)::float8 AS average,
                    COUNT(*)::int AS count
             FROM readings
             WHERE user_id = $1 AND reading_date BETWEEN $2::date AND $3::date`,
            [userId, from, to]
        );
        return { from, to, ...rows[0] };
    }

    try {
        await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");

        const daily = await summary(selectedDate, selectedDate);
        const monthToDate = await summary(monthStart, selectedDate);
        const monthly = await summary(previousStart, previousEnd);

        const { rows: readings } = await client.query(
            `SELECT id, reading_date::text AS date, slot, glucose_value AS value,
                    created_at AS "createdAt", updated_at AS "updatedAt"
             FROM readings
             WHERE user_id = $1 AND reading_date = $2::date
             ORDER BY array_position($3::text[], slot), id`,
            [userId, selectedDate, slots]
        );

        await client.query("COMMIT");
        res.json({
            data: { selectedDate, daily: { ...daily, readings }, monthToDate, monthly },
        });
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
});