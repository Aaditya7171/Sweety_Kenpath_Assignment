import type { Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

const key = Buffer.from(process.env.JWT_SECRET ?? "", "utf8");
if (key.length < 32) throw new Error("JWT_SECRET must be at least 32 bytes");

export const sessionCookieName = "sweety_session";

const jwtOptions = {
    issuer: "sweety",
    audience: "sweety-web",
};

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
} as const;

export function setSessionCookie(res: Response, userId: string) {
    const token = jwt.sign({}, key, {
        ...jwtOptions,
        algorithm: "HS256",
        subject: userId,
        expiresIn: "24h",
    });

    res.cookie(sessionCookieName, token, {
        ...cookieOptions,
        maxAge: 24 * 60 * 60 * 1000,
    });
}

const sessionClaims = z.object({
    sub: z.uuid(),
    exp: z.number(),
});

export function getSessionUserId(token: unknown): string | null {
    if (typeof token !== "string") return null;

    try {
        const claims = jwt.verify(token, key, {
            ...jwtOptions,
            algorithms: ["HS256"],
            maxAge: "24h",
        });
        return sessionClaims.parse(claims).sub;
    } catch {
        return null;
    }
}

export function clearSessionCookie(res: Response) {
    res.clearCookie(sessionCookieName, cookieOptions);
}