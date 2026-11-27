import type { Response } from "express";
import jwt from "jsonwebtoken";

const key = Buffer.from(process.env.JWT_SECRET ?? "", "utf8");
if (key.length < 32) throw new Error("JWT_SECRET must be at least 32 bytes");

export const sessionCookieName = "sweety_session";

export function setSessionCookie(res: Response, userId: string) {
    const token = jwt.sign({}, key, {
        algorithm: "HS256",
        subject: userId,
        issuer: "sweety",
        audience: "sweety-web",
        expiresIn: "24h",
    });

    res.cookie(sessionCookieName, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 24 * 60 * 60 * 1000,
    });
}