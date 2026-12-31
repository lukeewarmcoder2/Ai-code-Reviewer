"use client";

import { useState } from "react";

const PRO_PRICE_MONTHLY = 9;
const PRO_DAILY_LIMIT = 400;
const FREE_DAILY_LIMIT = 5;
const DAYS_PER_MONTH = 30;

export default function PricingCalculator() {
    const [dailyReviews, setDailyReviews] = useState(40);

    const monthlyReviews = dailyReviews * DAYS_PER_MONTH;
    const costPerReview = PRO_PRICE_MONTHLY / monthlyReviews;
    const multiplierVsFree = dailyReviews / FREE_DAILY_LIMIT;
    const needsPro = dailyReviews > FREE_DAILY_LIMIT;

    return (
        <div className="panel-surface rounded-2xl p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-300">
                        Unit Economics Estimator
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-white">
                        Effective cost at {dailyReviews} reviews / day
                    </h2>
                </div>
                <span className="tabular-nums rounded-lg border border-slate-400/15 bg-slate-900 px-3 py-1 font-mono text-xs text-slate-300">
                    {multiplierVsFree.toFixed(1)}× Free quota
                </span>
            </div>

            <div className="mt-5">
                <input
                    type="range"
                    min={1}
                    max={PRO_DAILY_LIMIT}
                    step={1}
                    value={dailyReviews}
                    onChange={(e) => setDailyReviews(Number(e.target.value))}
                    aria-label="Daily reviews slider"
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-indigo-500"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
                    <span>1/day</span>
                    <span>5/day (Free cap)</span>
                    <span>200/day</span>
                    <span>400/day (PRO cap)</span>
                </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-3.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Monthly Volume
                    </p>
                    <p className="tabular-nums mt-1 font-mono text-xl font-bold text-white">
                        {monthlyReviews.toLocaleString()}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">
                        {dailyReviews} × 30 days
                    </p>
                </div>

                <div className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-3.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        PRO Cost / Review
                    </p>
                    <p className="tabular-nums mt-1 font-mono text-xl font-bold text-emerald-400">
                        ${costPerReview < 0.01 ? costPerReview.toFixed(4) : costPerReview.toFixed(3)}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">
                        $9 ÷ {monthlyReviews.toLocaleString()}
                    </p>
                </div>

                <div className="rounded-xl border border-slate-400/10 bg-slate-900/50 p-3.5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Recommended Plan
                    </p>
                    <p
                        className={`mt-1 text-xl font-bold ${
                            needsPro ? "text-indigo-400" : "text-slate-100"
                        }`}
                    >
                        {needsPro ? "PRO ($9/mo)" : "Free ($0)"}
                    </p>
                    <p className="text-[10px] text-slate-500">
                        {needsPro
                            ? `Exceeds Free by ${dailyReviews - FREE_DAILY_LIMIT}/day`
                            : "Fits within Free quota"}
                    </p>
                </div>
            </div>
        </div>
    );
}
