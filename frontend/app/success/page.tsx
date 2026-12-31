import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";

export default function CheckoutSuccessPage() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-16">
            <div className="w-full rounded-2xl border border-emerald-500/30 bg-[#0d1118] p-8 text-center shadow-2xl shadow-emerald-950/30">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10">
                    <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
                    Welcome to PRO
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Your subscription is active. You now have 400 reviews per day and up to 5,000 lines per review.
                </p>
                <Link
                    href="/"
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:bg-indigo-500"
                >
                    Start Reviewing
                    <ArrowRight className="h-4 w-4" />
                </Link>
            </div>
        </main>
    );
}
