import Link from "next/link";
import { XCircle } from "lucide-react";

export default function CheckoutCancelPage() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-16">
            <div className="w-full rounded-2xl border border-slate-800/90 bg-[#0d1118] p-8 text-center shadow-2xl shadow-black/40">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-800/60">
                    <XCircle className="h-6 w-6 text-slate-300" />
                </span>
                <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
                    Checkout Canceled
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    No charge was made. You can continue using the Free plan or upgrade whenever you are ready.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link
                        href="/pricing"
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
                    >
                        View Pricing
                    </Link>
                    <Link
                        href="/"
                        className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                        Back to Editor
                    </Link>
                </div>
            </div>
        </main>
    );
}
