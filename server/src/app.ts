import express from "express";
import helmet from "helmet";
import { apiError, AppError } from "./middleware/error.js";
import { authRouter } from "./auth/routes.js";
import cookieParser from "cookie-parser";
import { readingsRouter } from "./readings/routes.js";
import { reportsRouter } from "./reports/routes.js";

export function createApp() {
    const app = express();
    const origin = process.env.APP_ORIGIN;
    if (!origin) throw new Error("APP_ORIGIN is required");

    app.use(helmet());

    app.use("/api", (req, res, next) => {
        res.set("Cache-Control", "no-store");

        const safe = ["GET", "HEAD", "OPTIONS"].includes(req.method);
        if (!safe && req.get("origin") !== origin) {
            throw new AppError(403, "INVALID_ORIGIN", "Request origin is not allowed.");
        }

        const hasBody = Number(req.headers["content-length"] ?? 0) > 0
            || req.headers["transfer-encoding"] !== undefined;

        if (hasBody && !req.is("application/json")) {
            throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Use application/json.");
        }

        next();
    })

    app.use("/api", express.json({ limit: "16kb" }));


    app.get("/api/health", (_req, res) => {
        res.json({ data: { status: "OK" } });
    });
    app.use("/api", cookieParser());
    app.use("/api/auth", authRouter);

    app.use("/api/readings", readingsRouter);

    app.use("/api/reports", reportsRouter);

    app.use("/api", () => {
        throw new AppError(404, "NOT_FOUND", "api route not found.");
    });

    app.use(apiError);
    return app;
}