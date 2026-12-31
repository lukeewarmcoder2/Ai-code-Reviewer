import { Router, Request, Response } from "express";
import { getDb } from "../db/index.js";
import { createReviewRepository } from "../db/reviewRepository.js";

// ─── Owner key extraction ────────────────────────────────────────────────────
// Prefer authenticated key/user identity over IP to avoid NAT collisions and
// X-Forwarded-For spoofing.

function getOwnerKey(req: Request): string {
    const apiKeyId = typeof req.headers["x-api-key-id"] === "string"
        ? req.headers["x-api-key-id"].trim()
        : "";
    if (apiKeyId) return apiKeyId;
    return req.ip || req.socket.remoteAddress || "unknown";
}

function parseResultJson(raw: string | null): unknown {
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const historyRouter = Router();

// GET / — list all reviews for this owner
historyRouter.get("/", (req: Request, res: Response): void => {
    const owner = getOwnerKey(req);
    const db = getDb();
    const repo = createReviewRepository(db);
    const rows = repo.getReviewsByClientIp(owner);

    const data = rows.map((r) => ({
        ...r,
        result: parseResultJson(r.result),
    }));

    res.status(200).json({ success: true, data });
});

// GET /:id — fetch a single review
historyRouter.get("/:id", (req: Request, res: Response): void => {
    const owner = getOwnerKey(req);
    const db = getDb();
    const repo = createReviewRepository(db);
    const reviewId = req.params.id as string;
    const row = repo.getReviewByIdAndIp(reviewId, owner);

    if (!row) {
        res.status(404).json({
            success: false,
            error: { code: "NOT_FOUND", message: "Review not found." },
        });
        return;
    }

    const data = {
        ...row,
        result: parseResultJson(row.result),
    };

    res.status(200).json({ success: true, data });
});

// DELETE /:id — delete a review
historyRouter.delete("/:id", (req: Request, res: Response): void => {
    const owner = getOwnerKey(req);
    const db = getDb();
    const repo = createReviewRepository(db);
    const reviewId = req.params.id as string;
    const deleted = repo.deleteReviewByIdAndIp(reviewId, owner);

    if (!deleted) {
        res.status(404).json({
            success: false,
            error: { code: "NOT_FOUND", message: "Review not found." },
        });
        return;
    }

    res.status(200).json({ success: true, message: "Review deleted." });
});
