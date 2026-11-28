import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import type { Express } from "express";
import type { Pool } from "pg";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const schema = `sweety_test_${randomUUID().replaceAll("-", "")}`;
const origin = "http://localhost:5173";
const password = randomUUID();
let app: Express;
let pool: Pool | undefined;
let createdSchema = false;

function inTestSchema(db: Pool) {
    async function connect() {
        const client = await db.connect();
        return {
            query(sql: string, values?: unknown[]) {
                if (sql.startsWith("BEGIN")) {
                    return client.query(`${sql}; SET LOCAL search_path TO ${schema}`);
                }
                return client.query(sql, values);
            },
            release: () => client.release(),
        };
    }

    async function query(sql: string, values?: unknown[]) {
        const client = await connect();
        try {
            await client.query("BEGIN");
            const result = await client.query(sql, values);
            await client.query("COMMIT");
            return result;
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }

    return { connect, query };
}

beforeAll(async () => {
    process.loadEnvFile(new URL("../../.env", import.meta.url));
    vi.stubEnv("APP_ORIGIN", origin);
    vi.stubEnv("JWT_SECRET", randomUUID());
    vi.stubEnv("NODE_ENV", "test");

    const db = (await import("../src/db/pool.js")).pool;
    pool = db;
    await db.query(`CREATE SCHEMA ${schema}`);
    createdSchema = true;

    const testDb = inTestSchema(db);
    const { rows } = await testDb.query("SELECT current_schema() AS name");
    expect(rows[0].name).toBe(schema);

    const migrations = new URL("../migrations/", import.meta.url);
    const files = (await readdir(migrations)).filter(name => name.endsWith(".sql")).sort();
    for (const file of files) {
        await testDb.query(await readFile(new URL(file, migrations), "utf8"));
    }

    vi.doMock("../src/db/pool.js", () => ({ pool: testDb }));
    app = (await import("../src/app.js")).createApp();
});

afterAll(async () => {
    try {
        if (createdSchema) await pool?.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
        await pool?.end();
        vi.doUnmock("../src/db/pool.js");
        vi.unstubAllEnvs();
    }
});

async function register(name: string) {
    const agent = request.agent(app).set("Origin", origin);
    await agent.post("/api/auth/register")
        .send({ name, email: `${name}@example.test`, password })
        .expect(201);
    return agent;
}

it("supports sign-in, session restoration, sign-out, and origin checks", async () => {
    const user = await register("session");
    const me = await user.get("/api/auth/me").expect(200);
    expect(me.body.data.email).toBe("session@example.test");

    await user.post("/api/auth/logout").unset("Origin").expect(403);
    await user.post("/api/auth/logout").expect(204);
    await user.get("/api/auth/me").expect(401);

    await user.post("/api/auth/login")
        .send({ email: "session@example.test", password }).expect(200);
    await user.get("/api/auth/me").expect(200);
});

it("validates readings, enforces slot uniqueness, and isolates each user's reports", async () => {
    const owner = await register("owner");
    const other = await register("other");
    const date = "2024-01-15";
    const listPath = `/api/readings?date=${date}`;
    const reading = { date, slot: "morning", value: 100 };
    const add = (body: typeof reading) => owner.post("/api/readings").send(body);

    await add({ ...reading, value: 39 }).expect(400);
    await add({ ...reading, value: 100.5 }).expect(400);
    await add({ ...reading, date: "2999-01-01" }).expect(400);

    const created = await add(reading).expect(201);
    const path = `/api/readings/${created.body.data.id}`;
    await add(reading).expect(409);
    await add({ ...reading, date: "2024-01-01", value: 120 }).expect(201);
    await add({ ...reading, date: "2023-12-31", value: 90 }).expect(201);
    const second = await owner.get("/api/readings?page=2&limit=1").expect(200);
    expect(second.body.meta).toEqual({ page: 2, limit: 1, total: 3, totalPages: 3 });
    expect(second.body.data).toHaveLength(1);
    expect(second.body.data[0].date).toBe("2024-01-01");

    const pastEnd = await owner.get("/api/readings?page=4&limit=1").expect(200);
    expect(pastEnd.body.data).toEqual([]);
    expect(pastEnd.body.meta.total).toBe(3);

    await owner.get("/api/readings?page=0").expect(400);
    await owner.get("/api/readings?page=1e2").expect(400);
    await owner.get("/api/readings?limit=101").expect(400);
    const reportPath = `/api/reports?date=${date}`;
    const report = (await owner.get(reportPath).expect(200)).body.data;
    expect(report.daily).toMatchObject({ count: 1, average: 100 });
    expect(report.monthToDate).toMatchObject({ count: 2, average: 110 });
    expect(report.monthly).toMatchObject({ from: "2023-12-01", to: "2023-12-31", average: 90 });

    const emptyPage = {
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
    await other.get(listPath).expect(200, emptyPage);
    const otherReport = await other.get(reportPath).expect(200);
    expect(otherReport.body.data.daily.count).toBe(0);
    await other.patch(path).send(reading).expect(404);
    await other.delete(path).expect(404);

    await owner.patch(path)
        .send({ ...reading, date: "2024-01-01" }).expect(409);
    const original = await owner.get(listPath).expect(200);
    expect(original.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(original.body.data[0]).toMatchObject(reading);

    await owner.patch(path)
        .send({ ...reading, slot: "after_lunch", value: 125 }).expect(200);
    await owner.delete(path).expect(204);
    await owner.get(listPath).expect(200, emptyPage);
});
