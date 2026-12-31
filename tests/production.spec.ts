import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import Stripe from "stripe";
import { eq, sql } from "drizzle-orm";
import { createDatabase, type AppDatabase } from "../src/db/index.js";
import { users } from "../src/db/schema.js";
import { createReviewRepository } from "../src/db/reviewRepository.js";
import { requireApiKey, safeEqualSecret } from "../src/middleware/auth.middleware.js";

// ─── In-memory DB setup ──────────────────────────────────────────────────────

let testDb: AppDatabase;
let failDb = false;

function initTestDb() {
    failDb = false;
    testDb = createDatabase(":memory:");
    testDb.run(sql`
        CREATE TABLE IF NOT EXISTS reviews (
            id TEXT PRIMARY KEY,
            client_ip TEXT NOT NULL,
            code_hash TEXT NOT NULL,
            code_length INTEGER NOT NULL,
            language TEXT,
            status TEXT NOT NULL,
            error_code TEXT,
            result TEXT,
            input_tokens INTEGER,
            output_tokens INTEGER,
            duration_ms INTEGER NOT NULL,
            created_at INTEGER NOT NULL
        )
    `);
    testDb.run(sql`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT,
            email TEXT NOT NULL UNIQUE,
            email_verified INTEGER,
            image TEXT,
            plan TEXT NOT NULL DEFAULT 'FREE',
            stripe_customer_id TEXT,
            stripe_subscription_id TEXT
        )
    `);
    testDb.run(sql`
        CREATE TABLE IF NOT EXISTS api_keys (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            key_hash TEXT NOT NULL,
            plan TEXT NOT NULL DEFAULT 'FREE',
            active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL
        )
    `);
}

vi.mock("../src/db/index.js", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../src/db/index.js")>();
    return {
        ...actual,
        getDb: () => {
            if (failDb) throw new Error("DB down");
            return testDb;
        },
    };
});

import { app } from "../src/index.js";

const TEST_INTERNAL_KEY = "test-internal-secret-key";
const TEST_ADMIN_KEY = "test-admin-secret-key";
const TEST_STRIPE_SECRET = "sk_test_dummy_key_for_unit_tests";
const TEST_WEBHOOK_SECRET = "whsec_test_secret_for_hmac_verification";
const stripeHelper = new Stripe(TEST_STRIPE_SECRET, { apiVersion: "2026-02-25.clover" });

beforeEach(() => {
    initTestDb();
    process.env.INTERNAL_API_KEY = TEST_INTERNAL_KEY;
    process.env.ADMIN_API_KEY = TEST_ADMIN_KEY;
    process.env.STRIPE_SECRET_KEY = TEST_STRIPE_SECRET;
    process.env.STRIPE_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
    delete process.env.STRIPE_PRO_PRICE_ID;
});

describe("safeEqualSecret & requireApiKey", () => {
    it("compares matching and non-matching secrets of any length safely", () => {
        expect(safeEqualSecret("abc", "abc")).toBe(true);
        expect(safeEqualSecret("abc", "abd")).toBe(false);
        expect(safeEqualSecret("short", "much-longer-secret")).toBe(false);
    });

    it("scopes internal requests by x-user-id and sanitizes x-override-plan", () => {
        const makeReq = (headers: Record<string, string>) => ({ headers });
        const next = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

        const reqAlice = makeReq({
            authorization: `Bearer ${TEST_INTERNAL_KEY}`,
            "x-user-id": "alice-1",
            "x-override-plan": "PRO",
        });
        requireApiKey(reqAlice as never, res as never, next);
        expect(reqAlice.headers["x-api-key-id"]).toBe("user:alice-1");
        expect(reqAlice.headers["x-api-key-plan"]).toBe("PRO");

        const reqSpoofed = makeReq({
            authorization: `Bearer ${TEST_INTERNAL_KEY}`,
            "x-user-id": "bob-2",
            "x-override-plan": "ENTERPRISE",
        });
        requireApiKey(reqSpoofed as never, res as never, next);
        expect(reqSpoofed.headers["x-api-key-id"]).toBe("user:bob-2");
        expect(reqSpoofed.headers["x-api-key-plan"]).toBe("FREE");
        expect(next).toHaveBeenCalledTimes(2);
    });

    it("clears spoofed identity headers on unauthorized requests", () => {
        const req = {
            headers: {
                authorization: "Bearer wrong-key",
                "x-api-key-id": "spoofed",
                "x-api-key-plan": "PRO",
            },
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();

        requireApiKey(req as never, res as never, next);
        expect(req.headers["x-api-key-id"]).toBeUndefined();
        expect(req.headers["x-api-key-plan"]).toBeUndefined();
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });
});

describe("Express security headers & readiness probe", () => {
    it("hides x-powered-by and sets hardened security headers", async () => {
        const res = await request(app).get("/health");
        expect(res.status).toBe(200);
        expect(res.headers["x-powered-by"]).toBeUndefined();
        expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
        expect(res.headers["permissions-policy"]).toContain("camera=()");
    });

    it("GET /ready returns 200 when DB is reachable and 503 when unreachable", async () => {
        const ok = await request(app).get("/ready");
        expect(ok.status).toBe(200);
        expect(ok.body.status).toBe("ready");

        failDb = true;
        const down = await request(app).get("/ready");
        expect(down.status).toBe(503);
        expect(down.body.error.code).toBe("DB_UNAVAILABLE");
    });
});

describe("History owner scoping & malformed JSON resilience", () => {
    it("isolates history by authenticated user ID and tolerates corrupt result JSON", async () => {
        const repo = createReviewRepository(testDb);
        repo.saveReview({
            id: "r-alice",
            clientIp: "user:alice-1",
            code: "const a = 1;",
            status: "success",
            result: { bugs: [] },
            durationMs: 50,
        });
        testDb.run(sql`UPDATE reviews SET result = '{not-json' WHERE id = 'r-alice'`);
        repo.saveReview({
            id: "r-bob",
            clientIp: "user:bob-2",
            code: "const b = 2;",
            status: "success",
            result: { bugs: ["bob bug"] },
            durationMs: 60,
        });

        const aliceRes = await request(app)
            .get("/api/history")
            .set("Authorization", `Bearer ${TEST_INTERNAL_KEY}`)
            .set("X-User-Id", "alice-1");

        expect(aliceRes.status).toBe(200);
        expect(aliceRes.body.data).toHaveLength(1);
        expect(aliceRes.body.data[0].id).toBe("r-alice");
        expect(aliceRes.body.data[0].result).toBeNull();
    });
});

describe("Stripe checkout & raw-body webhook lifecycle", () => {
    it("returns 400 on missing userId and 503 when price ID is missing", async () => {
        const missing = await request(app)
            .post("/api/stripe/checkout")
            .set("Authorization", `Bearer ${TEST_INTERNAL_KEY}`)
            .send({});
        expect(missing.status).toBe(400);

        const unconfigured = await request(app)
            .post("/api/stripe/checkout")
            .set("Authorization", `Bearer ${TEST_INTERNAL_KEY}`)
            .send({ userId: "u-1" });
        expect(unconfigured.status).toBe(503);
        expect(unconfigured.body.error.code).toBe("STRIPE_NOT_CONFIGURED");
    });

    it("rejects invalid webhook signatures with 400", async () => {
        const res = await request(app)
            .post("/api/stripe/webhook")
            .set("Content-Type", "application/json")
            .set("Stripe-Signature", "t=1,v1=deadbeef")
            .send(JSON.stringify({ id: "evt_bad", type: "checkout.session.completed" }));

        expect(res.status).toBe(400);
    });

    it("verifies signed webhook events and updates user plan across lifecycle", async () => {
        testDb.insert(users).values({
            id: "u-stripe-1",
            email: "pro@example.com",
            plan: "FREE",
        }).run();

        // 1. checkout.session.completed -> PRO
        const completedPayload = JSON.stringify({
            id: "evt_complete",
            type: "checkout.session.completed",
            data: {
                object: {
                    mode: "subscription",
                    client_reference_id: "u-stripe-1",
                    customer: "cus_123",
                    subscription: "sub_123",
                },
            },
        });
        const completedSig = stripeHelper.webhooks.generateTestHeaderString({
            payload: completedPayload,
            secret: TEST_WEBHOOK_SECRET,
        });
        const r1 = await request(app)
            .post("/api/stripe/webhook")
            .set("Content-Type", "application/json")
            .set("Stripe-Signature", completedSig)
            .send(completedPayload);
        expect(r1.status).toBe(200);
        expect(testDb.select().from(users).where(eq(users.id, "u-stripe-1")).get()?.plan).toBe("PRO");

        // 2. customer.subscription.updated (canceled) -> FREE
        const updatedPayload = JSON.stringify({
            id: "evt_update",
            type: "customer.subscription.updated",
            data: {
                object: {
                    id: "sub_123",
                    customer: "cus_123",
                    status: "canceled",
                },
            },
        });
        const updatedSig = stripeHelper.webhooks.generateTestHeaderString({
            payload: updatedPayload,
            secret: TEST_WEBHOOK_SECRET,
        });
        const r2 = await request(app)
            .post("/api/stripe/webhook")
            .set("Content-Type", "application/json")
            .set("Stripe-Signature", updatedSig)
            .send(updatedPayload);
        expect(r2.status).toBe(200);
        expect(testDb.select().from(users).where(eq(users.id, "u-stripe-1")).get()?.plan).toBe("FREE");
    });
});

describe("Admin stats RBAC (ADMIN_API_KEY truth table)", () => {
    it("returns 503 when ADMIN_API_KEY is unset (fail-closed)", async () => {
        delete process.env.ADMIN_API_KEY;
        const res = await request(app)
            .get("/api/admin/stats")
            .set("Authorization", `Bearer ${TEST_INTERNAL_KEY}`);
        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe("CONFIG_ERROR");
    });

    it("returns 401 when Authorization header is missing or malformed", async () => {
        const missing = await request(app).get("/api/admin/stats");
        expect(missing.status).toBe(401);

        const malformed = await request(app)
            .get("/api/admin/stats")
            .set("Authorization", TEST_ADMIN_KEY);
        expect(malformed.status).toBe(401);
    });

    it("returns 401 for INTERNAL_API_KEY or wrong token", async () => {
        const internalRes = await request(app)
            .get("/api/admin/stats")
            .set("Authorization", `Bearer ${TEST_INTERNAL_KEY}`);
        expect(internalRes.status).toBe(401);

        const wrongRes = await request(app)
            .get("/api/admin/stats")
            .set("Authorization", "Bearer not-the-admin-key");
        expect(wrongRes.status).toBe(401);
    });

    it("returns 200 with system stats when ADMIN_API_KEY matches", async () => {
        const res = await request(app)
            .get("/api/admin/stats")
            .set("Authorization", `Bearer ${TEST_ADMIN_KEY}`);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toMatchObject({
            totalReviews: 0,
            successRate: 0,
            avgDurationMs: 0,
            totalInputTokens: 0,
            totalOutputTokens: 0,
        });
    });
});
