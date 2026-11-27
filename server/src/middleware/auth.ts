import type { RequestHandler } from "express";
import { getSessionUserId, sessionCookieName } from "../auth/session.js";
import { pool } from "../db/pool.js";
import { AppError } from "./error.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
    const id = getSessionUserId(req.cookies?.[sessionCookieName]);
    if (!id) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");

    const { rows } = await pool.query(
        "SELECT id, name, email FROM users WHERE id = $1",
        [id]
    );

    if (!rows[0]) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");

    res.locals.user = rows[0];
    next();
};