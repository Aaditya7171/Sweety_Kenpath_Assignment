import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import { z } from "zod";
import { pool } from "../db/pool.js";
import { AppError } from "../middleware/error.js";
import { setSessionCookie, clearSessionCookie } from "./session.js";
import { requireAuth } from "../middleware/auth.js";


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
const loginSchema = registerSchema.pick({ email: true, password: true });
const dummyHash = await bcrypt.hash("unused login comparison", 12);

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
    if (!user) throw new AppError(409, "EMAIL_EXISTS", "Email is already Registered..");

    setSessionCookie(res, user.id);
    res.status(201).json({ data: user });
});

authRouter.post("/login", authLimiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);

    const result = await pool.query<{
        id: string;
        name: string;
        email: string;
        password_hash: string;
    }>(
        "SELECT id, name, email, password_hash FROM users WHERE email = $1",
        [email]
    );

    const user = result.rows[0];
    const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash);

    if (!user || !matches) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    setSessionCookie(res, user.id);
    res.json({ data: { id: user.id, name: user.name, email: user.email } });
});

authRouter.get("/me", requireAuth, (_req, res) => {
    res.json({ data: res.locals.user });
});

authRouter.post("/logout", (_req, res) => {
    clearSessionCookie(res);
    res.status(204).end();
});