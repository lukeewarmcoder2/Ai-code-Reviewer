// ─── Types ───────────────────────────────────────────────────────────────────

export interface RateLimitConfig {
    windowMs: number;
    maxRequests: number;
}

export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    retryAfterMs: number;
}

// ─── Sliding Window Rate Limiter ─────────────────────────────────────────────

export class RateLimiter {
    private readonly windowMs: number;
    private readonly maxRequests: number;
    private readonly store = new Map<string, number[]>();
    private lastPruneAt = 0;

    constructor(config: RateLimitConfig) {
        this.windowMs = config.windowMs;
        this.maxRequests = config.maxRequests;
    }

    /**
     * Check whether a request from `key` is allowed.
     * Mutates internal state: records the timestamp if allowed.
     * @param maxOverride — per-call limit override (e.g. plan-based)
     */
    check(key: string, maxOverride?: number): RateLimitResult {
        const now = Date.now();
        if (this.store.size >= 1_000 && now - this.lastPruneAt >= this.windowMs / 4) {
            this.prune(now);
        }
        const windowStart = now - this.windowMs;
        const max = maxOverride ?? this.maxRequests;

        if (max <= 0) {
            return {
                allowed: false,
                remaining: 0,
                retryAfterMs: this.windowMs,
            };
        }

        // Get or create entry, prune expired timestamps
        let timestamps = this.store.get(key) ?? [];
        timestamps = timestamps.filter((t) => t > windowStart);

        if (timestamps.length >= max) {
            // Blocked — calculate when the oldest entry in the window expires
            const oldestInWindow = Math.min(...timestamps);
            const rawRetryAfterMs = oldestInWindow + this.windowMs - now;
            const retryAfterMs = Math.min(Math.max(rawRetryAfterMs, 0), this.windowMs);

            this.store.set(key, timestamps);

            return {
                allowed: false,
                remaining: 0,
                retryAfterMs,
            };
        }

        // Allowed — record this request
        timestamps.push(now);
        this.store.set(key, timestamps);

        return {
            allowed: true,
            remaining: max - timestamps.length,
            retryAfterMs: 0,
        };
    }

    /**
     * Remove keys whose timestamps have all expired (bounds memory growth).
     * Returns the number of evicted keys.
     */
    prune(now: number = Date.now()): number {
        const windowStart = now - this.windowMs;
        let removed = 0;

        for (const [key, timestamps] of this.store.entries()) {
            const active = timestamps.filter((t) => t > windowStart);
            if (active.length === 0) {
                this.store.delete(key);
                removed++;
            } else if (active.length < timestamps.length) {
                this.store.set(key, active);
            }
        }

        this.lastPruneAt = now;
        return removed;
    }

    /**
     * Current number of tracked keys in memory.
     */
    get size(): number {
        return this.store.size;
    }

    /**
     * Remove all entries for a key (useful for testing or admin resets).
     */
    reset(key: string): void {
        this.store.delete(key);
    }

    /**
     * Clear all entries (useful for testing).
     */
    resetAll(): void {
        this.store.clear();
    }
}

// ─── Default limiter: 5 requests per 24 hours ───────────────────────────────

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export const defaultLimiter = new RateLimiter({
    windowMs: TWENTY_FOUR_HOURS_MS,
    maxRequests: 5,
});
