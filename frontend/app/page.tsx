"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
    AlertTriangle,
    X,
    Bug,
    BarChart3,
    Shield,
    Rocket,
    ArrowRight,
    Eye,
} from "lucide-react";
import ResultsTabs, { type AIReviewResult } from "@/components/results/ResultsTabs";
import { SAMPLE_PREVIEW_CODE, SAMPLE_PREVIEW_RESULT } from "@/lib/sample-preview";

// Monaco must be loaded client-side only (no SSR)
const EditorView = dynamic(() => import("@/components/editor/EditorView"), {
    ssr: false,
    loading: () => (
        <div className="panel-surface flex h-[640px] items-center justify-center rounded-2xl text-sm text-slate-400">
            Initializing editor…
        </div>
    ),
});

const PILLARS = [
    {
        icon: Bug,
        title: "Bug Detection",
        desc: "Off-by-one errors, null dereferences, and logic flaws.",
        color: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
        icon: BarChart3,
        title: "Big-O Growth Curve",
        desc: "Plotted asymptotic time & space curves with 2n doubling ratios.",
        color: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    },
    {
        icon: Shield,
        title: "Security Audit",
        desc: "SQL injection, XSS, unsafe eval(), and unvalidated input.",
        color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
        icon: Rocket,
        title: "Exact LCS Diff",
        desc: "Line-by-line rewrite diff with one-click copy and apply.",
        color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
] as const;

export default function Home() {
    const [code, setCode] = useState<string>(SAMPLE_PREVIEW_CODE);
    const [result, setResult] = useState<AIReviewResult | null>(null);
    const [submittedCode, setSubmittedCode] = useState<string>("");
    const [isSamplePreview, setIsSamplePreview] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleResult = useCallback((data: Record<string, unknown>, submitted: string) => {
        setResult(data as unknown as AIReviewResult);
        setSubmittedCode(submitted);
        setIsSamplePreview(false);
        setError(null);
    }, []);

    const handleError = useCallback((msg: string) => {
        setError(msg);
        setResult(null);
        setIsSamplePreview(false);
    }, []);

    const handlePreviewSample = () => {
        setCode(SAMPLE_PREVIEW_CODE);
        setSubmittedCode(SAMPLE_PREVIEW_CODE);
        setResult(SAMPLE_PREVIEW_RESULT);
        setIsSamplePreview(true);
        setError(null);
    };

    const handleApplyCode = useCallback((improved: string) => {
        setCode(improved);
    }, []);

    const isAuthError = Boolean(error && /unauthorized|log in|sign in/i.test(error));
    const isLimitError = Boolean(error && /limit|exceeds|upgrade/i.test(error));

    return (
        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
            {/* Compact hero bar */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="text-2xl font-bold tracking-[-0.025em] text-white sm:text-3xl">
                        Instant, mathematically grounded code reviews
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Inspect live cyclomatic complexity, Big-O growth curves, security risks, and an exact LCS rewrite diff.
                    </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3 text-xs">
                    <span className="tabular-nums rounded-lg border border-slate-400/15 bg-slate-900/70 px-3 py-1.5 text-slate-300">
                        Free: <strong className="text-white">5/day</strong> · PRO:{" "}
                        <Link href="/pricing" className="font-semibold text-indigo-400 transition hover:text-indigo-300">
                            400/day
                        </Link>
                    </span>
                </div>
            </div>

            {/* Split-pane workbench */}
            <div className="grid gap-6 lg:grid-cols-12">
                <section className="lg:col-span-6">
                    <EditorView
                        code={code}
                        onCodeChange={setCode}
                        onResult={handleResult}
                        onError={handleError}
                        onLoadingChange={setLoading}
                    />
                </section>

                <section className="flex flex-col lg:col-span-6">
                    {error && (
                        <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                                <div className="space-y-2">
                                    <p>{error}</p>
                                    {isAuthError && (
                                        /* eslint-disable-next-line @next/next/no-html-link-for-pages -- API auth route requires full navigation */
                                        <a
                                            href="/api/auth/signin"
                                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1 text-xs font-semibold text-white transition hover:bg-rose-500/30"
                                        >
                                            Sign In to Continue
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </a>
                                    )}
                                    {isLimitError && (
                                        <Link
                                            href="/pricing"
                                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo-500"
                                        >
                                            Upgrade to PRO (400/day)
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </Link>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setError(null)}
                                aria-label="Dismiss error"
                                className="rounded-md p-1 text-rose-300/70 transition hover:bg-rose-500/20 hover:text-white"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    )}

                    {loading && <ResultsSkeleton />}

                    {!loading && result && (
                        <ResultsTabs
                            data={result}
                            originalCode={submittedCode}
                            isSamplePreview={isSamplePreview}
                            onApplyCode={handleApplyCode}
                        />
                    )}

                    {!loading && !result && (
                        <div className="panel-surface flex flex-1 flex-col justify-center rounded-2xl border-dashed p-6 sm:p-8">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <p className="text-base font-semibold text-slate-100">
                                        Analysis report will appear here
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        Run <span className="font-semibold text-slate-200">Review Code</span> (or press{" "}
                                        <span className="font-mono text-slate-300">Ctrl/⌘ + Enter</span>), or preview a sample report instantly.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handlePreviewSample}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
                                >
                                    <Eye className="h-3.5 w-3.5" />
                                    Preview sample report
                                </button>
                            </div>

                            <div className="mt-6 grid gap-3 sm:grid-cols-2">
                                {PILLARS.map((pillar) => {
                                    const Icon = pillar.icon;
                                    return (
                                        <div
                                            key={pillar.title}
                                            className="rounded-xl border border-slate-400/10 bg-slate-900/45 p-4"
                                        >
                                            <span
                                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${pillar.color}`}
                                            >
                                                <Icon className="h-4 w-4" />
                                            </span>
                                            <h2 className="mt-3 text-sm font-semibold text-slate-100">
                                                {pillar.title}
                                            </h2>
                                            <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                                {pillar.desc}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}

function ResultsSkeleton() {
    return (
        <div aria-label="Analyzing code" className="flex flex-col gap-4 animate-pulse">
            <div className="panel-surface flex items-center gap-4 rounded-2xl p-5">
                <div className="h-[84px] w-[84px] rounded-full bg-slate-800/80" />
                <div className="flex-1 space-y-2.5">
                    <div className="h-3 w-24 rounded bg-slate-800/80" />
                    <div className="h-5 w-40 rounded-full bg-slate-800/80" />
                    <div className="grid grid-cols-2 gap-2 pt-1">
                        <div className="h-2 rounded-full bg-slate-800/70" />
                        <div className="h-2 rounded-full bg-slate-800/70" />
                    </div>
                </div>
            </div>
            <div className="h-11 rounded-xl border border-slate-400/15 bg-[#0a0e15]" />
            <div className="panel-surface space-y-3 rounded-2xl p-5">
                <div className="h-14 rounded-xl bg-slate-800/60" />
                <div className="h-14 rounded-xl bg-slate-800/50" />
                <div className="h-28 rounded-xl bg-slate-800/35" />
            </div>
        </div>
    );
}
