import Link from "next/link";

export default function CheckoutCancelPage() {
    return (
        <main className="min-h-screen bg-gray-950 text-white flex items-center justify-center px-6">
            <div className="max-w-md rounded-2xl border border-gray-800 bg-gray-900 p-8 text-center">
                <h1 className="text-2xl font-bold">Checkout Canceled</h1>
                <p className="mt-3 text-sm text-gray-300">
                    No charge was made. You can upgrade to PRO whenever you are ready.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                    <Link
                        href="/pricing"
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700 transition"
                    >
                        View Pricing
                    </Link>
                    <Link
                        href="/"
                        className="rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 text-sm font-semibold hover:bg-gray-700 transition"
                    >
                        Back to Editor
                    </Link>
                </div>
            </div>
        </main>
    );
}
