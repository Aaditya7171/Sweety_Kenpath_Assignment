import express from "express";
export function createApp() {
    const app = express();

    app.get("/api/health", (_req, res) => {
        res.json({ data: { status: "OK" } });
    });

    return app;
}