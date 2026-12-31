import { PLAN_LIMITS } from "../config/plans.js";

// ─── Plan Limits ─────────────────────────────────────────────────────────────

export const LINE_LIMIT_FREE = 300;
export const LINE_LIMIT_PRO = 5_000;

export const DAILY_LIMIT_FREE = PLAN_LIMITS.FREE;
export const DAILY_LIMIT_PRO = PLAN_LIMITS.PRO;

export const MAX_CODE_LENGTH = 50_000; // characters

// ─── Rate Limit Window ───────────────────────────────────────────────────────

export const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
