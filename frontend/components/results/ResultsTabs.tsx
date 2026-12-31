"use client";

import { useEffect, useMemo, useState } from "react";
import {
    Bug,
    BarChart3,
    Shield,
    Sparkles,
    Rocket,
    Copy,
    Check,
    CheckCircle2,
    AlertCircle,
    Clock,
    Cpu,
    ArrowUpLeft,
    GitCompare,
    FileCode2,
} from "lucide-react";
import { clsx } from "clsx";
import { motion, AnimatePresence } from "framer-motion";
import {
    buildCurvePoints,
    computeCategoryBreakdown,
    computeDiamondPoints,
    computeLineDiff,
    evaluateComplexity,
    getDoublingFactor,
    getScoreGrade,
    normalizeComplexity,
    type ComplexityClass,
} from "@/lib/metrics";

export interface AIReviewResult {
    bugs: string[];
    complexity: { time: string; space: string; explanation: string };
    cleanCode: string[];
    security: string[];
    optimization: string[];
    improvedCode: string;
    qualityScore?: number;
}

const TABS = [
    { key: "bugs", label: "Bugs", shortcut: "1", icon: Bug, accent: "text-rose-400" },
    { key: "security", label: "Security", shortcut: "2", icon: Shield, accent: "text-amber-400" },
    { key: "complexity", label: "Complexity", shortcut: "3", icon: BarChart3, accent: "text-sky-400" },
    { key: "cleanCode", label: "Clean", shortcut: "4", icon: Sparkles, accent: "text-emerald-400" },
    { key: "optimized", label: "Optimized", shortcut: "5", icon: Rocket, accent: "text-indigo-400" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const RING_RADIUS = 32;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function getScoreMeta(score: number) {
    if (score >= 80) {
        return {
            stroke: "#34d399",
            text: "text-emerald-400",
            label: "Strong quality",
            badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
        };
    }
    if (score >= 50) {
        return {
            stroke: "#fbbf24",
            text: "text-amber-400",
            label: "Needs refinement",
            badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
        };
    }
    return {
        stroke: "#fb7185",
        text: "text-rose-400",
        label: "Critical issues",
        badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    };
}

export default function ResultsTabs({
    data,
    originalCode,
    isSamplePreview = false,
    onApplyCode,
}: {
    data: AIReviewResult;
    originalCode?: string;
    isSamplePreview?: boolean;
    onApplyCode?: (improved: string) => void;
}) {
    const [active, setActive] = useState<TabKey>("bugs");
    const [codeView, setCodeView] = useState<"diff" | "clean">("diff");
    const [copied, setCopied] = useState(false);

    // Keyboard shortcuts 1-5 (when focus is outside inputs/Monaco)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === "INPUT" ||
                    target.tagName === "TEXTAREA" ||
                    target.tagName === "SELECT" ||
                    target.isContentEditable ||
                    target.closest(".monaco-editor"))
            ) {
                return;
            }
            const idx = Number(e.key) - 1;
            if (idx >= 0 && idx < TABS.length) {
                setActive(TABS[idx].key);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const score =
        typeof data.qualityScore === "number"
            ? Math.min(100, Math.max(0, Math.round(data.qualityScore)))
            : null;
    const scoreMeta = score !== null ? getScoreMeta(score) : null;
    const grade = score !== null ? getScoreGrade(score) : null;
    const dashOffset =
        score !== null ? RING_CIRCUMFERENCE * (1 - score / 100) : RING_CIRCUMFERENCE;

    const breakdown = useMemo(
        () =>
            computeCategoryBreakdown({
                bugs: data.bugs.length,
                security: data.security.length,
                cleanCode: data.cleanCode.length,
                optimization: data.optimization.length,
            }),
        [data.bugs.length, data.security.length, data.cleanCode.length, data.optimization.length]
    );

    const diff = useMemo(
        () =>
            originalCode && data.improvedCode
                ? computeLineDiff(originalCode, data.improvedCode)
                : null,
        [originalCode, data.improvedCode]
    );

    const timeClass = useMemo(
        () => normalizeComplexity(data.complexity.time),
        [data.complexity.time]
    );
    const spaceClass = useMemo(
        () => normalizeComplexity(data.complexity.space),
        [data.complexity.space]
    );

    const counts: Record<TabKey, number | null> = {
        bugs: data.bugs.length,
        security: data.security.length,
        complexity: null,
        cleanCode: data.cleanCode.length,
        optimized: data.optimization.length,
    };

    const handleCopy = async () => {
        if (!data.improvedCode) return;
        try {
            await navigator.clipboard.writeText(data.improvedCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard unavailable in insecure contexts
        }
    };

    return (
        <div className="flex flex-col gap-4">
            {/* Quality Overview + 4-Axis Category Radar */}
            <div className="panel-surface rounded-2xl p-4 sm:p-5">
                {isSamplePreview && (
                    <div className="mb-3 flex items-center justify-between rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-3 py-1.5 text-[11px] text-indigo-200">
                        <span className="font-medium">
                            Sample preview report · simulated output for the default snippet (no API key used)
                        </span>
                        <span className="font-mono uppercase tracking-wider text-indigo-300">Demo</span>
                    </div>
                )}

                <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="flex flex-col gap-4">
                        {/* Score Ring + Grade */}
                        {score !== null && scoreMeta && grade && (
                            <div className="flex items-center gap-4">
                                <div className="relative h-[84px] w-[84px] shrink-0">
                                    <svg className="h-[84px] w-[84px] -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                                        <circle
                                            cx="40"
                                            cy="40"
                                            r={RING_RADIUS}
                                            fill="none"
                                            stroke="#1e293b"
                                            strokeWidth="6"
                                        />
                                        <motion.circle
                                            cx="40"
                                            cy="40"
                                            r={RING_RADIUS}
                                            fill="none"
                                            stroke={scoreMeta.stroke}
                                            strokeWidth="6"
                                            strokeLinecap="round"
                                            strokeDasharray={RING_CIRCUMFERENCE}
                                            initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
                                            animate={{ strokeDashoffset: dashOffset }}
                                            transition={{ duration: 0.75, ease: "easeOut" }}
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className={clsx("tabular-nums text-2xl font-bold leading-none", scoreMeta.text)}>
                                            {score}
                                        </span>
                                        <span className="mt-0.5 font-mono text-[10px] font-semibold text-slate-400">
                                            {grade}
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                                        Overall Quality
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                        <span
                                            className={clsx(
                                                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                                                scoreMeta.badge
                                            )}
                                        >
                                            {scoreMeta.label}
                                        </span>
                                        <span className="font-mono text-xs text-slate-400">
                                            {data.complexity.time} · {data.complexity.space}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Category index bars */}
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                            {breakdown.map((b) => (
                                <div key={b.label} className="space-y-1">
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="text-slate-300">{b.label}</span>
                                        <span className="tabular-nums font-mono text-slate-400">
                                            {b.score}%
                                        </span>
                                    </div>
                                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${b.score}%` }}
                                            transition={{ duration: 0.6, ease: "easeOut" }}
                                            className={clsx(
                                                "h-full rounded-full",
                                                b.score >= 80
                                                    ? "bg-emerald-400"
                                                    : b.score >= 50
                                                      ? "bg-amber-400"
                                                      : "bg-rose-400"
                                            )}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Orthogonal 4-Axis Radar Diamond */}
                    <DiamondRadar
                        scores={[
                            breakdown[0].score,
                            breakdown[1].score,
                            breakdown[2].score,
                            breakdown[3].score,
                        ]}
                    />
                </div>
                <p className="mt-3 text-[10px] text-slate-500">
                    Category index is computed deterministically from finding counts (correctness −22/bug, security −30/vuln, cleanliness −10/note, efficiency −12/opt).
                </p>
            </div>

            {/* Tab Bar */}
            <div
                role="tablist"
                aria-label="Review categories"
                className="flex gap-1 overflow-x-auto rounded-xl border border-slate-400/15 bg-[#0a0e15] p-1"
            >
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const count = counts[tab.key];
                    const isActive = active === tab.key;
                    return (
                        <button
                            key={tab.key}
                            role="tab"
                            type="button"
                            aria-selected={isActive}
                            onClick={() => setActive(tab.key)}
                            className={clsx(
                                "relative flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition",
                                isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
                            )}
                        >
                            {isActive && (
                                <motion.span
                                    layoutId="activeResultTab"
                                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                                    className="absolute inset-0 rounded-lg bg-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                                />
                            )}
                            <span className="relative z-10 flex items-center gap-1.5">
                                <Icon className={clsx("h-3.5 w-3.5", isActive && tab.accent)} />
                                <span>{tab.label}</span>
                                {count !== null && (
                                    <span
                                        className={clsx(
                                            "tabular-nums rounded-full px-1.5 text-[10px] font-semibold",
                                            count > 0 && (tab.key === "bugs" || tab.key === "security")
                                                ? "bg-rose-500/20 text-rose-300"
                                                : "bg-slate-700/80 text-slate-300"
                                        )}
                                    >
                                        {count}
                                    </span>
                                )}
                                <kbd className="hidden rounded border border-slate-700/80 bg-slate-900/70 px-1 font-mono text-[9px] text-slate-500 xl:inline">
                                    {tab.shortcut}
                                </kbd>
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Tab Panel */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={active}
                    role="tabpanel"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.16 }}
                    className="panel-surface min-h-[340px] rounded-2xl p-5"
                >
                    {active === "bugs" && (
                        <ListSection
                            items={data.bugs}
                            emptyMsg="No bugs detected in this snippet."
                            tone="danger"
                        />
                    )}

                    {active === "security" && (
                        <ListSection
                            items={data.security}
                            emptyMsg="No security vulnerabilities detected."
                            tone="warning"
                        />
                    )}

                    {active === "complexity" && (
                        <div className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <ComplexityCard
                                    icon={<Clock className="h-4 w-4 text-sky-400" />}
                                    label="Time Complexity"
                                    value={data.complexity.time}
                                    doubling={getDoublingFactor(timeClass)}
                                />
                                <ComplexityCard
                                    icon={<Cpu className="h-4 w-4 text-indigo-400" />}
                                    label="Space Complexity"
                                    value={data.complexity.space}
                                    doubling={getDoublingFactor(spaceClass)}
                                />
                            </div>

                            <BigOChart timeClass={timeClass} spaceClass={spaceClass} />

                            <div className="rounded-xl border border-slate-400/15 bg-slate-900/50 p-4">
                                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                                    Asymptotic Analysis
                                </p>
                                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                                    {data.complexity.explanation}
                                </p>
                            </div>
                        </div>
                    )}

                    {active === "cleanCode" && (
                        <ListSection
                            items={data.cleanCode}
                            emptyMsg="Code already follows clean practices."
                            tone="positive"
                        />
                    )}

                    {active === "optimized" && (
                        <div className="space-y-4">
                            {data.optimization.length > 0 && (
                                <ListSection items={data.optimization} emptyMsg="" tone="info" />
                            )}

                            {data.improvedCode && (
                                <div className="overflow-hidden rounded-xl border border-slate-400/15 bg-[#06090f]">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/10 bg-slate-900/70 px-3 py-2">
                                        <div className="flex items-center gap-2">
                                            {diff && (
                                                <div className="flex rounded-md border border-slate-700/80 bg-slate-950/70 p-0.5 text-[11px]">
                                                    <button
                                                        type="button"
                                                        onClick={() => setCodeView("diff")}
                                                        className={clsx(
                                                            "flex items-center gap-1 rounded px-2 py-0.5 font-medium transition",
                                                            codeView === "diff"
                                                                ? "bg-slate-800 text-white"
                                                                : "text-slate-400 hover:text-slate-200"
                                                        )}
                                                    >
                                                        <GitCompare className="h-3 w-3" />
                                                        Diff
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setCodeView("clean")}
                                                        className={clsx(
                                                            "flex items-center gap-1 rounded px-2 py-0.5 font-medium transition",
                                                            codeView === "clean"
                                                                ? "bg-slate-800 text-white"
                                                                : "text-slate-400 hover:text-slate-200"
                                                        )}
                                                    >
                                                        <FileCode2 className="h-3 w-3" />
                                                        Clean
                                                    </button>
                                                </div>
                                            )}

                                            {diff && (
                                                <span className="tabular-nums font-mono text-[11px] text-slate-400">
                                                    <span className="text-emerald-400">+{diff.added}</span>{" "}
                                                    <span className="text-rose-400">−{diff.removed}</span>{" "}
                                                    <span className="text-slate-500">={diff.unchanged}</span>
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            {onApplyCode && (
                                                <button
                                                    type="button"
                                                    onClick={() => onApplyCode(data.improvedCode)}
                                                    className="flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
                                                >
                                                    <ArrowUpLeft className="h-3.5 w-3.5" />
                                                    Apply
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => void handleCopy()}
                                                className="flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
                                            >
                                                {copied ? (
                                                    <>
                                                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                                                        Copied
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="h-3.5 w-3.5" />
                                                        Copy
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {diff && codeView === "diff" && !diff.truncated ? (
                                        <div className="overflow-x-auto py-2 font-mono text-xs leading-5">
                                            {diff.lines.map((line, idx) => (
                                                <div
                                                    key={idx}
                                                    className={clsx(
                                                        "flex px-3 whitespace-pre",
                                                        line.type === "add" && "bg-emerald-500/10 text-emerald-200",
                                                        line.type === "remove" && "bg-rose-500/10 text-rose-200",
                                                        line.type === "equal" && "text-slate-300"
                                                    )}
                                                >
                                                    <span className="tabular-nums w-7 shrink-0 select-none text-right text-slate-600 pr-2">
                                                        {line.oldLine ?? ""}
                                                    </span>
                                                    <span className="tabular-nums w-7 shrink-0 select-none text-right text-slate-600 pr-2">
                                                        {line.newLine ?? ""}
                                                    </span>
                                                    <span
                                                        className={clsx(
                                                            "w-4 shrink-0 select-none font-semibold",
                                                            line.type === "add"
                                                                ? "text-emerald-400"
                                                                : line.type === "remove"
                                                                  ? "text-rose-400"
                                                                  : "text-slate-600"
                                                        )}
                                                    >
                                                        {line.type === "add" ? "+" : line.type === "remove" ? "−" : " "}
                                                    </span>
                                                    <span>{line.text || " "}</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-emerald-300 sm:text-[13px]">
                                            <code>{data.improvedCode}</code>
                                        </pre>
                                    )}
                                </div>
                            )}

                            {!data.improvedCode && data.optimization.length === 0 && (
                                <p className="text-sm text-slate-400">No optimizations suggested.</p>
                            )}
                        </div>
                    )}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

// ─── Subcomponents ───────────────────────────────────────────────────────────

function DiamondRadar({ scores }: { scores: [number, number, number, number] }) {
    const size = 148;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 48;
    const rings = [25, 50, 75, 100];
    const dataPoly = computeDiamondPoints(scores, cx, cy, radius);

    return (
        <div className="mx-auto flex flex-col items-center">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Category index radar chart">
                {rings.map((r) => (
                    <polygon
                        key={r}
                        points={computeDiamondPoints([r, r, r, r], cx, cy, radius)}
                        fill="none"
                        stroke="rgba(148,163,184,0.16)"
                        strokeWidth="1"
                    />
                ))}
                <line x1={cx} y1={cy - radius} x2={cx} y2={cy + radius} stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
                <line x1={cx - radius} y1={cy} x2={cx + radius} y2={cy} stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
                <motion.polygon
                    points={dataPoly}
                    fill="rgba(99,102,241,0.22)"
                    stroke="#818cf8"
                    strokeWidth="2"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    style={{ transformOrigin: `${cx}px ${cy}px` }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                />
                <text x={cx} y={13} textAnchor="middle" className="fill-slate-400 text-[9px] font-medium">
                    Bugs
                </text>
                <text x={size - 4} y={cy + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-medium">
                    Sec
                </text>
                <text x={cx} y={size - 6} textAnchor="middle" className="fill-slate-400 text-[9px] font-medium">
                    Clean
                </text>
                <text x={4} y={cy + 3} textAnchor="start" className="fill-slate-400 text-[9px] font-medium">
                    Perf
                </text>
            </svg>
        </div>
    );
}

function BigOChart({
    timeClass,
    spaceClass,
}: {
    timeClass: ComplexityClass;
    spaceClass: ComplexityClass;
}) {
    const W = 420;
    const H = 160;
    const pad = 22;
    const maxN = 16;

    const maxY = Math.max(
        evaluateComplexity(timeClass, maxN),
        evaluateComplexity(spaceClass, maxN),
        maxN * 2
    );
    const timePts = buildCurvePoints(timeClass, 32, maxN, maxY, W, H, pad);
    const spacePts = buildCurvePoints(spaceClass, 32, maxN, maxY, W, H, pad);
    const refLinearPts = buildCurvePoints("O(n)", 32, maxN, maxY, W, H, pad);
    const refQuadPts = buildCurvePoints("O(n^2)", 32, maxN, maxY, W, H, pad);

    return (
        <div className="rounded-xl border border-slate-400/15 bg-[#06090f] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-slate-300">Asymptotic Growth Curve (n = 1 → {maxN})</span>
                <div className="flex items-center gap-3 font-mono text-[10px]">
                    <span className="flex items-center gap-1 text-sky-400">
                        <span className="h-0.5 w-3 bg-sky-400" />
                        Time {timeClass}
                    </span>
                    <span className="flex items-center gap-1 text-indigo-400">
                        <span className="h-0.5 w-3 bg-indigo-400" />
                        Space {spaceClass}
                    </span>
                    <span className="flex items-center gap-1 text-slate-500">
                        <span className="h-0.5 w-3 border-t border-dashed border-slate-500" />
                        O(n)/O(n²) ref
                    </span>
                </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Big-O growth chart">
                {[0.25, 0.5, 0.75, 1].map((t) => {
                    const y = H - pad - t * (H - pad * 2);
                    return (
                        <line
                            key={t}
                            x1={pad}
                            y1={y}
                            x2={W - pad}
                            y2={y}
                            stroke="rgba(148,163,184,0.1)"
                            strokeWidth="1"
                        />
                    );
                })}
                <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="rgba(148,163,184,0.28)" strokeWidth="1" />
                <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="rgba(148,163,184,0.28)" strokeWidth="1" />
                <polyline points={refQuadPts} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="1" strokeDasharray="3 4" />
                <polyline points={refLinearPts} fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="1" strokeDasharray="3 4" />
                <polyline points={spacePts} fill="none" stroke="#818cf8" strokeWidth="2" strokeLinejoin="round" />
                <polyline points={timePts} fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinejoin="round" />
                <text x={pad} y={H - 6} className="fill-slate-500 font-mono text-[9px]">
                    n=1
                </text>
                <text x={W - pad} y={H - 6} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
                    n={maxN}
                </text>
            </svg>
        </div>
    );
}

function ComplexityCard({
    icon,
    label,
    value,
    doubling,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    doubling: string;
}) {
    return (
        <div className="rounded-xl border border-slate-400/15 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-2">
                    {icon}
                    {label}
                </span>
                <span className="tabular-nums rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    2n → {doubling}
                </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white">{value}</p>
        </div>
    );
}

function ListSection({
    items,
    emptyMsg,
    tone,
}: {
    items: string[];
    emptyMsg: string;
    tone: "danger" | "warning" | "positive" | "info";
}) {
    if (items.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-900/30 py-14 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-400/80" />
                <p className="mt-3 text-sm font-medium text-slate-300">{emptyMsg}</p>
            </div>
        );
    }

    const styles = {
        danger: "border-rose-500/20 bg-rose-500/5 text-rose-300",
        warning: "border-amber-500/20 bg-amber-500/5 text-amber-300",
        positive: "border-emerald-500/20 bg-emerald-500/5 text-emerald-300",
        info: "border-indigo-500/20 bg-indigo-500/5 text-indigo-300",
    }[tone];

    return (
        <ul className="space-y-2.5">
            {items.map((item, i) => (
                <li
                    key={i}
                    className={clsx(
                        "flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-relaxed text-slate-200",
                        styles
                    )}
                >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 opacity-85" />
                    <span>{item}</span>
                </li>
            ))}
        </ul>
    );
}
