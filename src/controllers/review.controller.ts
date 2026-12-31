import { randomUUID } from "node:crypto";
import { ReviewRequestSchema } from "../middleware/validate.middleware.js";
import { defaultLimiter } from "../middleware/rateLimit.middleware.js";
import { reviewCode, AIReviewError } from "../services/claude.service.js";
import { logReviewCost, logReviewError, logRateLimit } from "../utils/logger.js";
import { getCachedReview, recordReview } from "../db/persistence.js";
import { PLAN_LIMITS, type PlanName } from "../config/plans.js";
import { LINE_LIMIT_FREE, LINE_LIMIT_PRO } from "../utils/constants.js";

// ─── Client-facing error messages (never expose internals) ──────────────────

const PUBLIC_MESSAGES: Record<string, string> = {
    AI_UNAVAILABLE: "The AI service is currently unavailable.",
    AI_MALFORMED_RESPONSE: "The AI service returned an invalid response.",
};

// ─── Response type ───────────────────────────────────────────────────────────

export type ReviewHttpResponse = {
    status: number;
    body: unknown;
    headers?: Record<string, string>;
};

// ─── Error code mapping ──────────────────────────────────────────────────────

const AI_ERROR_MAP: Record<string, { status: number; clientCode: string }> = {
    API_ERROR: { status: 502, clientCode: "AI_UNAVAILABLE" },
    EMPTY_RESPONSE: { status: 502, clientCode: "AI_UNAVAILABLE" },
    JSON_PARSE_ERROR: { status: 502, clientCode: "AI_MALFORMED_RESPONSE" },
    VALIDATION_FAILED: { status: 502, clientCode: "AI_MALFORMED_RESPONSE" },
    UNKNOWN: { status: 502, clientCode: "AI_UNAVAILABLE" },
};

// ─── Response builders ───────────────────────────────────────────────────────

function success(
    data: unknown,
    headers: Record<string, string>
): ReviewHttpResponse {
    return { status: 200, body: { success: true, data }, headers };
}

function failure(
    status: number,
    code: string,
    message: string,
    headers: Record<string, string>
): ReviewHttpResponse {
    return {
        status,
        body: { success: false, error: { code, message } },
        headers,
    };
}

// ─── Handler ─────────────────────────────────────────────────────────────────

export async function handleReviewRequest(
    input: unknown,
    clientIp: string,
    apiKeyId: string,
    apiKeyPlan: PlanName = "FREE"
): Promise<ReviewHttpResponse> {
    const startTime = performance.now();
    const requestId = randomUUID();
    const rateKey = apiKeyId || clientIp || "anonymous";
    const planLimit = PLAN_LIMITS[apiKeyPlan];

    const baseHeaders: Record<string, string> = {
        "X-Request-Id": requestId,
        "Content-Type": "application/json",
    };

    // ── 1. Input validation ──────────────────────────────────────────────────

    const parsed = ReviewRequestSchema.safeParse(input);

    if (!parsed.success) {
        const issues = parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ");
        return failure(400, "INVALID_INPUT", issues, baseHeaders);
    }

    const { code, language, level } = parsed.data;

    // ── 1.5. Plan-based line limits ──────────────────────────────────────────

    const maxLines = apiKeyPlan === "PRO" ? LINE_LIMIT_PRO : LINE_LIMIT_FREE;
    const lineCount = code.split("\n").length;

    if (lineCount > maxLines) {
        return failure(
            400,
            "CODE_TOO_LONG",
            `Code exceeds the ${maxLines}-line limit for your ${apiKeyPlan} plan. You sent ${lineCount} lines.`,
            baseHeaders
        );
    }

    // ── 2. Rate limit check ──────────────────────────────────────────────────

    const rateResult = defaultLimiter.check(rateKey, planLimit);

    const rateLimitHeaders: Record<string, string> = {
        ...baseHeaders,
        "X-RateLimit-Limit": planLimit.toString(),
        "X-RateLimit-Remaining": rateResult.remaining.toString(),
    };

    if (!rateResult.allowed) {
        const retryAfterSeconds = Math.ceil(rateResult.retryAfterMs / 1000);

        logRateLimit({
            requestId,
            clientIp: rateKey,
            retryAfterMs: rateResult.retryAfterMs,
        });

        return failure(
            429,
            "RATE_LIMIT_EXCEEDED",
            `Rate limit exceeded. Try again in ${retryAfterSeconds} seconds.`,
            {
                ...rateLimitHeaders,
                "Retry-After": retryAfterSeconds.toString(),
            }
        );
    }

    // ── 2.5. Cache check ─────────────────────────────────────────────────────

    const cachedResult = getCachedReview(code, language, level);
    if (cachedResult) {
        logReviewCost({
            inputTokens: 0,
            outputTokens: 0,
            clientIp: rateKey,
            durationMs: Math.round(performance.now() - startTime),
        });

        return success(cachedResult, { ...rateLimitHeaders, "X-Cache": "HIT" });
    }

    // ── 3. AI engine call ────────────────────────────────────────────────────

    try {
        const result = await reviewCode(code, language, level);
        const durationMs = Math.round(performance.now() - startTime);
        const inputTokens = Math.ceil(code.length / 4);
        const outputTokens = Math.ceil(JSON.stringify(result).length / 4);

        // Dual: stdout log (observability) + DB write (persistence)
        logReviewCost({
            inputTokens,
            outputTokens,
            clientIp: rateKey,
            durationMs,
        });

        const persistResult = recordReview({
            id: requestId,
            clientIp: rateKey,
            code,
            language,
            level,
            status: "success",
            result,
            inputTokens,
            outputTokens,
            durationMs,
        });

        // If DB write fails, log to stderr — response still succeeds
        if (!persistResult.ok) {
            logReviewError({
                requestId,
                errorCode: "PERSISTENCE_FAILURE",
                clientIp: rateKey,
                durationMs,
            });
        }

        return success(result, rateLimitHeaders);
    } catch (err: unknown) {
        const durationMs = Math.round(performance.now() - startTime);

        if (err instanceof AIReviewError) {
            const mapping = AI_ERROR_MAP[err.code] ?? {
                status: 500,
                clientCode: "INTERNAL_ERROR",
            };

            // Dual: stderr log + DB write
            logReviewError({
                requestId,
                errorCode: err.code,
                clientIp: rateKey,
                durationMs,
            });

            recordReview({
                id: requestId,
                clientIp: rateKey,
                code,
                language,
                level,
                status: "error",
                errorCode: err.code,
                durationMs,
            });

            return failure(
                mapping.status,
                mapping.clientCode,
                PUBLIC_MESSAGES[mapping.clientCode] ?? "An unexpected error occurred.",
                rateLimitHeaders
            );
        }

        logReviewError({
            requestId,
            errorCode: "UNEXPECTED",
            clientIp: rateKey,
            durationMs,
        });

        recordReview({
            id: requestId,
            clientIp: rateKey,
            code,
            language,
            level,
            status: "error",
            errorCode: "UNEXPECTED",
            durationMs,
        });

        return failure(
            500,
            "INTERNAL_ERROR",
            "An unexpected error occurred. Please try again later.",
            rateLimitHeaders
        );
    }
}
