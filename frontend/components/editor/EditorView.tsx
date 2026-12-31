"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { Play, Loader2, RotateCcw, Wand2, GraduationCap, Zap, FileCode2 } from "lucide-react";
import { clsx } from "clsx";
import { analyzeCodeTelemetry } from "@/lib/metrics";
import { SAMPLE_PREVIEW_CODE } from "@/lib/sample-preview";

const FREE_LINE_LIMIT = 300;
const MAX_CHAR_LIMIT = 50_000;

const LANGUAGES = [
    { value: "javascript", label: "JavaScript", file: "snippet.js" },
    { value: "typescript", label: "TypeScript", file: "snippet.ts" },
    { value: "python", label: "Python", file: "snippet.py" },
    { value: "java", label: "Java", file: "Example.java" },
    { value: "cpp", label: "C++", file: "solution.cpp" },
] as const;

const SAMPLES: Record<string, string> = {
    javascript: SAMPLE_PREVIEW_CODE,
    typescript: `export function hasDuplicates(items: number[]): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = 0; j < items.length; j++) {
      if (i !== j && items[i] === items[j]) {
        return true;
      }
    }
  }
  return false;
}
`,
    python: `def find_average(nums):
    total = 0
    for i in range(len(nums) + 1):
        total += nums[i]
    return total / len(nums)

def run_user_expr(expr):
    return eval(expr)
`,
    java: `public class Example {
    public static int sumPairs(int[] nums, int target) {
        int count = 0;
        for (int i = 0; i < nums.length; i++) {
            for (int j = i + 1; j < nums.length; j++) {
                if (nums[i] + nums[j] == target) count++;
            }
        }
        return count;
    }
}
`,
    cpp: `#include <vector>
int findMax(std::vector<int> arr) {
    int maxVal = 0;
    for (int i = 0; i <= arr.size(); i++) {
        if (arr[i] > maxVal) maxVal = arr[i];
    }
    return maxVal;
}
`,
};

interface EditorViewProps {
    code: string;
    onCodeChange: (code: string) => void;
    onResult: (data: Record<string, unknown>, submittedCode: string) => void;
    onError: (msg: string) => void;
    onLoadingChange?: (loading: boolean) => void;
}

export default function EditorView({
    code,
    onCodeChange,
    onResult,
    onError,
    onLoadingChange,
}: EditorViewProps) {
    const [language, setLanguage] = useState<string>("javascript");
    const [level, setLevel] = useState<"beginner" | "advanced">("beginner");
    const [loading, setLoading] = useState(false);
    const [cursor, setCursor] = useState({ line: 1, column: 1 });

    const telemetry = useMemo(() => analyzeCodeTelemetry(code), [code]);
    const activeLang = LANGUAGES.find((l) => l.value === language) ?? LANGUAGES[0];
    const linePct = Math.min(100, (telemetry.lines / FREE_LINE_LIMIT) * 100);
    const isNearLineLimit = telemetry.lines >= FREE_LINE_LIMIT * 0.8 && telemetry.lines <= FREE_LINE_LIMIT;
    const isOverLineLimit = telemetry.lines > FREE_LINE_LIMIT;
    const isOverCharLimit = telemetry.chars > MAX_CHAR_LIMIT;

    const handleSubmit = useCallback(async () => {
        if (loading) return;
        if (!code.trim()) {
            onError("Please paste or load some code before running a review.");
            return;
        }
        if (isOverCharLimit) {
            onError(`Code exceeds the ${MAX_CHAR_LIMIT.toLocaleString()}-character maximum.`);
            return;
        }

        setLoading(true);
        onLoadingChange?.(true);
        try {
            const res = await fetch("/api/review", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, language, level }),
            });
            const json = await res.json();
            if (!res.ok) {
                onError(json?.error?.message ?? `Request failed (${res.status}).`);
            } else {
                onResult(json.data, code);
            }
        } catch (err) {
            onError(err instanceof Error ? err.message : "Network error. Please try again.");
        } finally {
            setLoading(false);
            onLoadingChange?.(false);
        }
    }, [code, language, level, loading, isOverCharLimit, onResult, onError, onLoadingChange]);

    const submitRef = useRef(handleSubmit);
    useEffect(() => {
        submitRef.current = handleSubmit;
    }, [handleSubmit]);

    const handleEditorMount: OnMount = (editor, monaco) => {
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
            void submitRef.current();
        });
        editor.onDidChangeCursorPosition((e) => {
            setCursor({ line: e.position.lineNumber, column: e.position.column });
        });
    };

    const handleLanguageChange = (nextLang: string) => {
        const currentSample = SAMPLES[language];
        setLanguage(nextLang);
        if (!code.trim() || code === currentSample) {
            onCodeChange(SAMPLES[nextLang] ?? "");
        }
    };

    return (
        <div className="panel-surface flex flex-col overflow-hidden rounded-2xl">
            {/* IDE Window Header */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-400/10 bg-[#080c12] px-3.5 py-2">
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-700/80" />
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-700/80" />
                        <span className="h-2.5 w-2.5 rounded-full bg-slate-700/80" />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-md border border-slate-400/15 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] text-slate-200">
                        <FileCode2 className="h-3.5 w-3.5 text-indigo-400" />
                        {activeLang.file}
                    </div>
                </div>
                <span className="tabular-nums font-mono text-[11px] text-slate-400">
                    Ln {cursor.line}, Col {cursor.column}
                </span>
            </div>

            {/* Control Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/10 bg-slate-900/40 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        aria-label="Programming language"
                        className="rounded-lg border border-slate-400/20 bg-slate-950/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                    >
                        {LANGUAGES.map((l) => (
                            <option key={l.value} value={l.value}>
                                {l.label}
                            </option>
                        ))}
                    </select>

                    <div
                        role="group"
                        aria-label="Explanation level"
                        className="flex items-center rounded-lg border border-slate-400/20 bg-slate-950/80 p-0.5"
                    >
                        <button
                            type="button"
                            onClick={() => setLevel("beginner")}
                            className={clsx(
                                "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                                level === "beginner"
                                    ? "bg-indigo-600 text-white shadow-sm"
                                    : "text-slate-400 hover:text-slate-200"
                            )}
                        >
                            <GraduationCap className="h-3.5 w-3.5" />
                            Beginner
                        </button>
                        <button
                            type="button"
                            onClick={() => setLevel("advanced")}
                            className={clsx(
                                "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition",
                                level === "advanced"
                                    ? "bg-indigo-600 text-white shadow-sm"
                                    : "text-slate-400 hover:text-slate-200"
                            )}
                        >
                            <Zap className="h-3.5 w-3.5" />
                            Advanced
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => onCodeChange(SAMPLES[language] ?? SAMPLES.javascript)}
                        className="flex items-center gap-1 rounded-lg border border-slate-400/15 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-400/30 hover:bg-slate-800 hover:text-white"
                    >
                        <Wand2 className="h-3.5 w-3.5 text-indigo-400" />
                        Sample
                    </button>
                    <button
                        type="button"
                        onClick={() => onCodeChange("")}
                        title="Clear editor"
                        aria-label="Clear editor"
                        className="rounded-lg border border-slate-400/15 bg-slate-900/90 p-1.5 text-slate-400 transition hover:border-slate-400/30 hover:bg-slate-800 hover:text-white"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {/* Monaco Editor */}
            <div className="relative bg-[#0a0e14]">
                <Editor
                    height="440px"
                    language={language}
                    theme="vs-dark"
                    value={code}
                    onChange={(v) => onCodeChange(v ?? "")}
                    onMount={handleEditorMount}
                    options={{
                        fontSize: 13.5,
                        fontFamily: "var(--font-geist-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
                        lineHeight: 22,
                        minimap: { enabled: false },
                        padding: { top: 16, bottom: 16 },
                        scrollBeyondLastLine: false,
                        wordWrap: "on",
                        renderLineHighlight: "gutter",
                        smoothScrolling: true,
                    }}
                />
            </div>

            {/* Live Mathematical Telemetry Strip */}
            <div className="grid grid-cols-2 gap-px border-t border-slate-400/10 bg-slate-400/10 sm:grid-cols-4">
                <TelemetryCell
                    label="Est. CC"
                    value={String(telemetry.cyclomaticComplexity)}
                    hint="1 + branches"
                    tone={
                        telemetry.cyclomaticComplexity > 10
                            ? "danger"
                            : telemetry.cyclomaticComplexity > 5
                              ? "warn"
                              : "ok"
                    }
                />
                <TelemetryCell
                    label="Max Nesting"
                    value={`${telemetry.maxNestingDepth}`}
                    hint="scope depth"
                    tone={telemetry.maxNestingDepth > 3 ? "warn" : "neutral"}
                />
                <TelemetryCell
                    label="Est. Tokens"
                    value={telemetry.estTokens.toLocaleString()}
                    hint="⌈chars / 4⌉"
                    tone="neutral"
                />
                <TelemetryCell
                    label="UTF-8 Size"
                    value={
                        telemetry.utf8Bytes >= 1024
                            ? `${(telemetry.utf8Bytes / 1024).toFixed(1)} KB`
                            : `${telemetry.utf8Bytes} B`
                    }
                    hint={`${Math.round(telemetry.commentRatio * 100)}% comments`}
                    tone="neutral"
                />
            </div>

            {/* Footer Quota Bar & CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-400/10 bg-slate-900/50 px-4 py-3">
                <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                        <span
                            className={clsx(
                                isOverLineLimit
                                    ? "text-rose-300 font-semibold"
                                    : isNearLineLimit
                                      ? "text-amber-300"
                                      : "text-slate-300"
                            )}
                        >
                            {telemetry.lines} / {FREE_LINE_LIMIT} free lines
                        </span>
                        <span className={clsx(isOverCharLimit && "text-rose-400 font-semibold")}>
                            {telemetry.chars.toLocaleString()} / {MAX_CHAR_LIMIT.toLocaleString()} chars
                        </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                            className={clsx(
                                "h-full rounded-full transition-all duration-200",
                                isOverLineLimit
                                    ? "bg-rose-500"
                                    : isNearLineLimit
                                      ? "bg-amber-400"
                                      : "bg-indigo-500"
                            )}
                            style={{ width: `${linePct}%` }}
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    <span className="hidden items-center gap-1 text-[11px] text-slate-400 xl:inline-flex">
                        <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                            Ctrl/⌘
                        </kbd>
                        +
                        <kbd className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                            ↵
                        </kbd>
                    </span>
                    <button
                        type="button"
                        onClick={() => void handleSubmit()}
                        disabled={loading || isOverCharLimit}
                        className="flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Play className="h-4 w-4 fill-current" />
                        )}
                        {loading ? "Analyzing…" : "Review Code"}
                    </button>
                </div>
            </div>
        </div>
    );
}

function TelemetryCell({
    label,
    value,
    hint,
    tone,
}: {
    label: string;
    value: string;
    hint: string;
    tone: "ok" | "warn" | "danger" | "neutral";
}) {
    return (
        <div className="bg-[#0a0f18] px-3.5 py-2">
            <div className="flex items-center justify-between">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    {label}
                </span>
                <span className="font-mono text-[10px] text-slate-500">{hint}</span>
            </div>
            <p
                className={clsx(
                    "tabular-nums mt-0.5 font-mono text-sm font-semibold",
                    tone === "danger"
                        ? "text-rose-400"
                        : tone === "warn"
                          ? "text-amber-300"
                          : tone === "ok"
                            ? "text-emerald-300"
                            : "text-slate-100"
                )}
            >
                {value}
            </p>
        </div>
    );
}
