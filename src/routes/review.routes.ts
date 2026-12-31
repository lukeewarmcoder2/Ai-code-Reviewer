import { Router, Request, Response } from "express";
import { handleReviewRequest } from "../controllers/review.controller.js";
import type { PlanName } from "../config/plans.js";

// ─── Client IP extraction ────────────────────────────────────────────────────

function getClientIp(req: Request): string {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string") {
        return forwarded.split(",")[0].trim();
    }
    return req.socket.remoteAddress ?? "unknown";
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const reviewRouter = Router();

// Method guard — only POST allowed
reviewRouter.all("/", (req: Request, res: Response, next) => {
    if (req.method !== "POST") {
        res.status(405).json({
            success: false,
            error: {
                code: "METHOD_NOT_ALLOWED",
                message: `Method ${req.method} is not allowed. Use POST.`,
            },
        });
        return;
    }
    next();
});

// POST /api/review — delegates to review.controller
reviewRouter.post("/", async (req: Request, res: Response): Promise<void> => {
    const clientIp = getClientIp(req);
    const apiKeyId = typeof req.headers["x-api-key-id"] === "string" ? req.headers["x-api-key-id"] : "";
    const apiKeyPlan: PlanName = req.headers["x-api-key-plan"] === "PRO" ? "PRO" : "FREE";

    const response = await handleReviewRequest(req.body, clientIp, apiKeyId, apiKeyPlan);

    if (response.headers) {
        for (const [key, value] of Object.entries(response.headers)) {
            res.setHeader(key, value);
        }
    }

    res.status(response.status).json(response.body);
});
