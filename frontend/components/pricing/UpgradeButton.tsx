"use client";

import { useState } from "react";

export default function UpgradeButton() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleUpgrade = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/stripe/checkout", { method: "POST" });
            if (res.status === 401) {
                window.location.href = "/api/auth/signin";
                return;
            }
            const json = await res.json();
            if (json.url) {
                window.location.href = json.url;
            } else {
                setError(json.error?.message || "Checkout failed. Please try again.");
            }
        } catch {
            setError("Network error while starting checkout.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mt-8">
            <button
                onClick={handleUpgrade}
                disabled={loading}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
            >
                {loading ? "Redirecting…" : "Upgrade to PRO"}
            </button>
            {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
    );
}
