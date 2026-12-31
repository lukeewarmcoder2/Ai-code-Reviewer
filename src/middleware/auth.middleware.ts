import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { getDb } from "../db/index.js";
import { createAuthRepository } from "../db/authRepository.js";
import type { PlanName } from "../config/plans.js";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sha256(value: string): Buffer {
    return createHash("sha256").update(value).digest();
}

export function safeEqualSecret(candidate: string, expected: string): boolean {
    return timingSafeEqual(sha256(candidate), sha256(expected));
}

function unauthorized(res: Response): void {
    res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "Invalid API key." },
    });
}

// ─── Auth middleware ─────────────────────────────────────────────────────────
//
// Extracts API key from: Authorization: Bearer <key>
// Always overwrites x-api-key-id and x-api-key-plan to prevent spoofing.
// ─────────────────────────────────────────────────────────────────────────────

export function requireApiKey(req: Request, res: Response, next: NextFunction): void {
    delete req.headers["x-api-key-id"];
    delete req.headers["x-api-key-plan"];

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        unauthorized(res);
        return;
    }

    const rawKey = authHeader.slice(7).trim();
    if (!rawKey) {
        unauthorized(res);
        return;
    }

    // ─── Internal API Key (Next.js server-to-server) ─────────────────────
    const internalKey = process.env.INTERNAL_API_KEY?.trim();
    if (internalKey && safeEqualSecret(rawKey, internalKey)) {
        const rawUserId = typeof req.headers["x-user-id"] === "string"
            ? req.headers["x-user-id"].trim().slice(0, 128)
            : "";
        const plan: PlanName = req.headers["x-override-plan"] === "PRO" ? "PRO" : "FREE";

        // Scope by forwarded user ID so users do not share a single rate-limit bucket
        req.headers["x-api-key-id"] = rawUserId ? `user:${rawUserId}` : "";
        req.headers["x-api-key-plan"] = plan;
        next();
        return;
    }

    // ─── Customer API Key lookup ─────────────────────────────────────────
    const db = getDb();
    const auth = createAuthRepository(db);
    const keyInfo = auth.validateApiKey(rawKey);

    if (!keyInfo) {
        unauthorized(res);
        return;
    }

    req.headers["x-api-key-id"] = keyInfo.id;
    req.headers["x-api-key-plan"] = keyInfo.plan === "PRO" ? "PRO" : "FREE";

    next();
}

// ─── Admin auth middleware (dedicated ADMIN_API_KEY, fail-closed) ────────────

export function requireAdminKey(req: Request, res: Response, next: NextFunction): void {
    const adminKey = process.env.ADMIN_API_KEY?.trim();
    if (!adminKey) {
        res.status(503).json({
            success: false,
            error: { code: "CONFIG_ERROR", message: "Admin endpoint is not configured." },
        });
        return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        unauthorized(res);
        return;
    }

    const rawKey = authHeader.slice(7).trim();
    if (!rawKey || !safeEqualSecret(rawKey, adminKey)) {
        unauthorized(res);
        return;
    }

    next();
}
