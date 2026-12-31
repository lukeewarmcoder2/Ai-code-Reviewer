import Link from "next/link";
import { Check, Sparkles, Minus } from "lucide-react";
import UpgradeButton from "@/components/pricing/UpgradeButton";
import PricingCalculator from "@/components/pricing/PricingCalculator";

const FREE_FEATURES = [
    "5 reviews / day",
    "300 lines max per review",
    "Beginner & Advanced explanation modes",
    "Live cyclomatic complexity & Big-O curves",
];

const PRO_FEATURES = [
    "400 reviews / day",
    "5,000 lines max per review",
    "Priority Claude AI analysis",
    "Saved per-account review history",
    "Full optimized rewrites with LCS diff",
];

const COMPARISON = [
    { feature: "Daily reviews", free: "5 / day", pro: "400 / day" },
    { feature: "Max lines per review", free: "300 lines", pro: "5,000 lines" },
    { feature: "Max payload size", free: "50,000 chars", pro: "50,000 chars" },
    { feature: "Big-O curves & LCS diff", free: true, pro: true },
    { feature: "Beginner / Advanced modes", free: true, pro: true },
    { feature: "Saved review history", free: false, pro: true },
] as const;

export default function PricingPage() {
    return (
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
            <div className="mx-auto max-w-2xl text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Simple, transparent pricing
                </span>
                <h1 className="mt-4 text-4xl font-bold tracking-[-0.03em] text-white sm:text-5xl">
                    Review faster, ship cleaner code
                </h1>
                <p className="mt-3 text-sm text-slate-400 sm:text-base">
                    Start free for daily snippets, or scale to 400 reviews/day and 5,000-line modules with PRO.
                </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
                {/* Free Plan */}
                <div className="panel-surface flex flex-col rounded-2xl p-8">
                    <h2 className="text-lg font-semibold text-white">Free</h2>
                    <div className="mt-3 flex items-baseline gap-1">
                        <span className="tabular-nums text-4xl font-bold tracking-tight text-white">$0</span>
                        <span className="text-sm text-slate-400">forever</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                        Built for students and quick algorithm checks.
                    </p>
                    <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-300">
                        {FREE_FEATURES.map((feature) => (
                            <li key={feature} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>
                    <Link
                        href="/"
                        className="mt-8 block w-full rounded-lg border border-slate-400/20 bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-slate-200 transition hover:border-slate-400/35 hover:bg-slate-800"
                    >
                        Start Reviewing Free
                    </Link>
                </div>

                {/* PRO Plan */}
                <div className="relative flex flex-col rounded-2xl border border-indigo-400/50 bg-gradient-to-b from-indigo-950/45 via-[#0f1520] to-[#0a0e15] p-8 shadow-2xl shadow-indigo-500/15 ring-1 ring-indigo-500/20">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-indigo-300">PRO</h2>
                        <span className="rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                            80× Free capacity
                        </span>
                    </div>
                    <div className="mt-3 flex items-baseline gap-1">
                        <span className="tabular-nums text-4xl font-bold tracking-tight text-white">$9</span>
                        <span className="text-sm text-slate-400">/month</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                        Built for active developers and larger modules.
                    </p>
                    <ul className="mt-6 flex-1 space-y-3 text-sm text-slate-200">
                        {PRO_FEATURES.map((feature) => (
                            <li key={feature} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                                <span>{feature}</span>
                            </li>
                        ))}
                    </ul>
                    <UpgradeButton />
                </div>
            </div>

            <div className="mt-8">
                <PricingCalculator />
            </div>

            {/* Comparison Matrix */}
            <div className="panel-surface mt-8 overflow-hidden rounded-2xl">
                <div className="border-b border-slate-400/10 px-6 py-4">
                    <h2 className="text-sm font-semibold text-white">Plan Comparison</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-400/10 bg-slate-900/50 text-xs uppercase tracking-wider text-slate-400">
                            <tr>
                                <th className="px-6 py-3 font-medium">Capability</th>
                                <th className="px-6 py-3 font-medium">Free</th>
                                <th className="px-6 py-3 font-medium text-indigo-300">PRO</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-400/10 text-slate-300">
                            {COMPARISON.map((row) => (
                                <tr key={row.feature} className="hover:bg-slate-900/30">
                                    <td className="px-6 py-3.5 text-slate-200">{row.feature}</td>
                                    <td className="tabular-nums px-6 py-3.5 font-mono text-xs">
                                        {typeof row.free === "boolean" ? (
                                            row.free ? (
                                                <Check className="h-4 w-4 text-emerald-400" />
                                            ) : (
                                                <Minus className="h-4 w-4 text-slate-600" />
                                            )
                                        ) : (
                                            row.free
                                        )}
                                    </td>
                                    <td className="tabular-nums px-6 py-3.5 font-mono text-xs text-white">
                                        {typeof row.pro === "boolean" ? (
                                            row.pro ? (
                                                <Check className="h-4 w-4 text-indigo-400" />
                                            ) : (
                                                <Minus className="h-4 w-4 text-slate-600" />
                                            )
                                        ) : (
                                            row.pro
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    );
}
