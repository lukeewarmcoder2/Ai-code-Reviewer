// ─── Mathematical code telemetry, Big-O curve engine & LCS diff ──────────────

export interface CodeTelemetry {
    lines: number;
    nonBlankLines: number;
    commentRatio: number; // 0–1
    chars: number;
    utf8Bytes: number;
    estTokens: number;
    cyclomaticComplexity: number;
    maxNestingDepth: number;
}

const utf8Encoder = new TextEncoder();

function stripCommentsAndStrings(code: string): string {
    // Strip block comments, line comments, and string/template literals so control-flow
    // keywords inside strings/comments do not inflate complexity estimates.
    return code
        .replace(/\/\*[\s\S]*?\*\//g, " ")
        .replace(/\/\/[^\n]*/g, " ")
        .replace(/#[^\n]*/g, " ")
        .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
}

export function analyzeCodeTelemetry(code: string): CodeTelemetry {
    const linesArr = code.length === 0 ? [] : code.split("\n");
    const lines = linesArr.length;
    const nonBlankLines = linesArr.filter((l) => l.trim().length > 0).length;
    const commentLines = linesArr.filter((l) => /^\s*(\/\/|\/\*|\*|#)/.test(l)).length;
    const commentRatio = nonBlankLines === 0 ? 0 : Math.min(1, commentLines / nonBlankLines);

    const chars = code.length;
    const utf8Bytes = utf8Encoder.encode(code).length;
    const estTokens = Math.ceil(chars / 4);

    const sanitized = stripCommentsAndStrings(code);
    const branchPatterns = [
        /\b(if|elif|for|while|case|catch)\b/g,
        /&&|\|\||\?\?/g,
        /\?(?![.?])/g,
    ];
    let decisionPoints = 0;
    for (const re of branchPatterns) {
        const matches = sanitized.match(re);
        if (matches) decisionPoints += matches.length;
    }

    // Track brace nesting depth (falls back to 4-space indentation depth for Python-style code)
    let braceDepth = 0;
    let maxBraceDepth = 0;
    for (const ch of sanitized) {
        if (ch === "{") {
            braceDepth++;
            if (braceDepth > maxBraceDepth) maxBraceDepth = braceDepth;
        } else if (ch === "}" && braceDepth > 0) {
            braceDepth--;
        }
    }
    let maxIndentDepth = 0;
    if (maxBraceDepth === 0) {
        for (const l of linesArr) {
            if (!l.trim()) continue;
            const leading = l.match(/^\s*/)?.[0].replace(/\t/g, "    ").length ?? 0;
            const depth = Math.floor(leading / 4);
            if (depth > maxIndentDepth) maxIndentDepth = depth;
        }
    }

    return {
        lines,
        nonBlankLines,
        commentRatio,
        chars,
        utf8Bytes,
        estTokens,
        cyclomaticComplexity: 1 + decisionPoints,
        maxNestingDepth: Math.max(maxBraceDepth, maxIndentDepth),
    };
}

// ─── Big-O asymptotic curve evaluation ───────────────────────────────────────

export type ComplexityClass =
    | "O(1)"
    | "O(log n)"
    | "O(n)"
    | "O(n log n)"
    | "O(n^2)"
    | "O(n^3)"
    | "O(2^n)"
    | "O(n!)";

export function normalizeComplexity(raw: string): ComplexityClass {
    const s = raw.toLowerCase().replace(/\s+/g, "").replace(/²/g, "^2").replace(/³/g, "^3");
    if (s.includes("n!")) return "O(n!)";
    if (s.includes("2^n") || s.includes("exp")) return "O(2^n)";
    if (s.includes("n^3")) return "O(n^3)";
    if (s.includes("n^2") || s.includes("n*n") || s.includes("m*n") || s.includes("mn")) return "O(n^2)";
    if (s.includes("nlogn") || s.includes("n*logn") || s.includes("nlog(n)")) return "O(n log n)";
    if (s.includes("logn") || s.includes("log(n)")) return "O(log n)";
    if (s.includes("o(1)") || s === "1" || s.includes("constant")) return "O(1)";
    return "O(n)";
}

export function evaluateComplexity(cls: ComplexityClass, n: number): number {
    const safeN = Math.max(1, n);
    switch (cls) {
        case "O(1)":
            return 1;
        case "O(log n)":
            return Math.log2(safeN) + 1;
        case "O(n)":
            return safeN;
        case "O(n log n)":
            return safeN * Math.log2(safeN + 1);
        case "O(n^2)":
            return safeN * safeN;
        case "O(n^3)":
            return safeN * safeN * safeN;
        case "O(2^n)":
            return Math.pow(2, Math.min(safeN, 12));
        case "O(n!)": {
            const cap = Math.min(safeN, 7);
            let acc = 1;
            for (let i = 2; i <= cap; i++) acc *= i;
            return acc;
        }
    }
}

export function getDoublingFactor(cls: ComplexityClass): string {
    switch (cls) {
        case "O(1)":
            return "1.0×";
        case "O(log n)":
            return "~1.2×";
        case "O(n)":
            return "2.0×";
        case "O(n log n)":
            return "~2.2×";
        case "O(n^2)":
            return "4.0×";
        case "O(n^3)":
            return "8.0×";
        case "O(2^n)":
            return "2ⁿ×";
        case "O(n!)":
            return "≫ 2ⁿ×";
    }
}

export function buildCurvePoints(
    cls: ComplexityClass,
    samples: number,
    maxN: number,
    maxY: number,
    width: number,
    height: number,
    pad: number
): string {
    const safeMaxY = Math.max(1, maxY);
    const innerW = width - pad * 2;
    const innerH = height - pad * 2;
    const pts: string[] = [];

    for (let i = 0; i <= samples; i++) {
        const n = 1 + (i / samples) * (maxN - 1);
        const yRaw = evaluateComplexity(cls, n);
        const yNorm = Math.min(1, yRaw / safeMaxY);
        const x = pad + (i / samples) * innerW;
        const y = height - pad - yNorm * innerH;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }

    return pts.join(" ");
}

// ─── Exact LCS line diff (conservation: unchanged + removed = A, unchanged + added = B) ──

export type DiffLine = {
    type: "equal" | "add" | "remove";
    text: string;
    oldLine: number | null;
    newLine: number | null;
};

export interface DiffResult {
    lines: DiffLine[];
    added: number;
    removed: number;
    unchanged: number;
    truncated: boolean;
}

const MAX_LCS_LINES = 250;

export function computeLineDiff(original: string, improved: string): DiffResult {
    const a = original.replace(/\r\n/g, "\n").split("\n");
    const b = improved.replace(/\r\n/g, "\n").split("\n");

    if (a.length > MAX_LCS_LINES || b.length > MAX_LCS_LINES) {
        return {
            lines: b.map((text, idx) => ({ type: "equal", text, oldLine: null, newLine: idx + 1 })),
            added: Math.max(0, b.length - a.length),
            removed: Math.max(0, a.length - b.length),
            unchanged: Math.min(a.length, b.length),
            truncated: true,
        };
    }

    const m = a.length;
    const n = b.length;
    const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

    for (let i = m - 1; i >= 0; i--) {
        for (let j = n - 1; j >= 0; j--) {
            dp[i][j] =
                a[i] === b[j]
                    ? dp[i + 1][j + 1] + 1
                    : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }

    const lines: DiffLine[] = [];
    let i = 0;
    let j = 0;
    let added = 0;
    let removed = 0;
    let unchanged = 0;

    while (i < m && j < n) {
        if (a[i] === b[j]) {
            lines.push({ type: "equal", text: a[i], oldLine: i + 1, newLine: j + 1 });
            i++;
            j++;
            unchanged++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
            lines.push({ type: "remove", text: a[i], oldLine: i + 1, newLine: null });
            i++;
            removed++;
        } else {
            lines.push({ type: "add", text: b[j], oldLine: null, newLine: j + 1 });
            j++;
            added++;
        }
    }
    while (i < m) {
        lines.push({ type: "remove", text: a[i], oldLine: i + 1, newLine: null });
        i++;
        removed++;
    }
    while (j < n) {
        lines.push({ type: "add", text: b[j], oldLine: null, newLine: j + 1 });
        j++;
        added++;
    }

    return { lines, added, removed, unchanged, truncated: false };
}

// ─── Score grade & transparent category index ────────────────────────────────

export function getScoreGrade(score: number): string {
    if (score >= 95) return "A+";
    if (score >= 90) return "A";
    if (score >= 80) return "B";
    if (score >= 70) return "C";
    if (score >= 50) return "D";
    return "F";
}

export interface CategoryBreakdown {
    label: string;
    score: number;
    count: number;
}

export function computeCategoryBreakdown(counts: {
    bugs: number;
    security: number;
    cleanCode: number;
    optimization: number;
}): CategoryBreakdown[] {
    return [
        { label: "Correctness", score: Math.max(0, 100 - counts.bugs * 22), count: counts.bugs },
        { label: "Security", score: Math.max(0, 100 - counts.security * 30), count: counts.security },
        { label: "Cleanliness", score: Math.max(0, 100 - counts.cleanCode * 10), count: counts.cleanCode },
        { label: "Efficiency", score: Math.max(0, 100 - counts.optimization * 12), count: counts.optimization },
    ];
}

// ─── Diamond radar coordinates (4 orthogonal axes) ───────────────────────────

export function computeDiamondPoints(
    values: [number, number, number, number],
    cx: number,
    cy: number,
    radius: number
): string {
    const clamp = (v: number) => Math.min(100, Math.max(0, v)) / 100;
    const [top, right, bottom, left] = values.map(clamp);
    return [
        `${cx.toFixed(1)},${(cy - radius * top).toFixed(1)}`,
        `${(cx + radius * right).toFixed(1)},${cy.toFixed(1)}`,
        `${cx.toFixed(1)},${(cy + radius * bottom).toFixed(1)}`,
        `${(cx - radius * left).toFixed(1)},${cy.toFixed(1)}`,
    ].join(" ");
}
