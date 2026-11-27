import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { AppError } from "../middleware/error.js";
import { setSessionCookie } from "./session.js";

const registerSchema = z.strictObject({
    name: z.string().trim().min(1).max(80)
        .refine(s => !s.includes("\0"), "Invalid name."),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    password: z.string()
        .refine(s => [...s].length >= 8, "Use at least 8 characters.")
        .refine(s => Buffer.byteLength(s, "utf8") <= 72, "Password exceeds 72 bytes."),
});

const authLimiter = rateLimit({
    windowMs: 7 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later." },
    }
})

export const authRouter = Router();

authRouter.post("/register", authLimiter, async (req, res) => {
    const { name, email, password } = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query<{ id: string; name: string; email: string }>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING
         RETURNING id, name, email`,
        [name, email, hash]
    );

    const user = result.rows[0];
    if (!user) throw new AppError(409, "EMAIL_EXISTS", "Email is already registered.");

    setSessionCookie(res, user.id);
    res.status(201).json({ data: user });
});