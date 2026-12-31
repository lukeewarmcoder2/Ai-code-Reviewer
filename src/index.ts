import express from "express";
import cors from "cors";
import { sql } from "drizzle-orm";
import { reviewRouter } from "./routes/review.routes.js";
import { historyRouter } from "./routes/history.routes.js";
import { stripeRouter } from "./routes/stripe.routes.js";
import { handleAdminStatsRequest } from "./controllers/admin.controller.js";
import { requireApiKey, requireAdminKey } from "./middleware/auth.middleware.js";
import { closeDb, getDb } from "./db/index.js";
import type { ReviewHttpResponse } from "./controllers/review.controller.js";
import "dotenv/config";

// ─── Handler adapter ─────────────────────────────────────────────────────────

function sendHttpResponse(res: express.Response, result: ReviewHttpResponse): void {
    if (result.headers) {
        for (const [key, value] of Object.entries(result.headers)) {
            res.setHeader(key, value);
        }
    }
    res.status(result.status).json(result.body);
}

// ─── App ─────────────────────────────────────────────────────────────────────

export const app = express();

app.disable("x-powered-by");

// Trust first proxy hop when configured (e.g. TRUST_PROXY=1 on Render/Railway/Nginx)
if (process.env.TRUST_PROXY === "1" || process.env.TRUST_PROXY === "true") {
    app.set("trust proxy", 1);
}

// ─── Security headers ────────────────────────────────────────────────────────

app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "0");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
});

// ─── Middleware ──────────────────────────────────────────────────────────────

app.use(
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "Stripe-Signature"],
    })
);
// Stripe webhook requires the unparsed raw Buffer for signature verification
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));
app.use(express.json({ limit: "100kb" }));

// Handle JSON parse errors
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === "object" && "type" in err && (err as { type: string }).type === "entity.parse.failed") {
        res.status(400).json({
            success: false,
            error: { code: "INVALID_JSON", message: "Request body is not valid JSON." },
        });
        return;
    }
    next(err);
});

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use("/api/review", requireApiKey, reviewRouter);
app.use("/api/history", requireApiKey, historyRouter);
app.use("/api/stripe/checkout", requireApiKey);
app.use("/api/stripe", stripeRouter);

app.get("/api/admin/stats", requireAdminKey, (_req, res) => {
    sendHttpResponse(res, handleAdminStatsRequest());
});

// ─── Health & readiness probes ───────────────────────────────────────────────

app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
});

app.get("/ready", (_req, res) => {
    try {
        getDb().run(sql`SELECT 1`);
        res.status(200).json({ status: "ready" });
    } catch {
        res.status(503).json({
            status: "unavailable",
            error: { code: "DB_UNAVAILABLE", message: "Database is not reachable." },
        });
    }
});

// ─── 404 catch-all ───────────────────────────────────────────────────────────

app.use((_req, res) => {
    res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Endpoint not found." },
    });
});

// ─── Global error handler (never return Express HTML stack traces) ───────────

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    process.stderr.write(
        JSON.stringify({
            event: "unhandled_http_error",
            message: err instanceof Error ? err.message : String(err),
            timestamp: new Date().toISOString(),
        }) + "\n"
    );
    res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred. Please try again later." },
    });
});

// ─── Start server (only when run directly) ───────────────────────────────────

function warnMissingProductionEnv(): void {
    const required = ["ANTHROPIC_API_KEY", "INTERNAL_API_KEY"];
    const missing = required.filter((k) => !process.env[k]?.trim());
    if (missing.length > 0) {
        console.warn(`⚠️  Missing recommended environment variables: ${missing.join(", ")}`);
    }
}

const PORT = parseInt(process.env.PORT ?? "3001", 10);

const isMainModule =
    typeof process !== "undefined" &&
    process.argv[1] &&
    (process.argv[1].endsWith("index.ts") ||
        process.argv[1].endsWith("index.js") ||
        process.argv[1].endsWith("server.ts") ||
        process.argv[1].endsWith("server.js"));

if (isMainModule) {
    warnMissingProductionEnv();

    const server = app.listen(PORT, () => {
        console.log(`🚀 AI Code Review API listening on http://localhost:${PORT}`);
        console.log(`   POST /api/review`);
        console.log(`   GET  /api/admin/stats`);
        console.log(`   GET  /health`);
        console.log(`   GET  /ready`);
    });

    // ─── Graceful shutdown ───────────────────────────────────────────────────

    const shutdown = (signal: string) => {
        console.log(`\n📡 Received ${signal}. Shutting down gracefully...`);
        server.close(() => {
            closeDb();
            console.log("✅ Server and database closed.");
            process.exit(0);
        });

        // Force exit after 10 seconds
        setTimeout(() => {
            closeDb();
            console.error("⚠️  Forced shutdown after timeout.");
            process.exit(1);
        }, 10_000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}
