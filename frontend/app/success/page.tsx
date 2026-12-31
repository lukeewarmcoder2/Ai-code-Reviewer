import Link from "next/link";

export default function CheckoutSuccessPage() {
    return (
        <main className="min-h-screen bg-gray-950 text-white flex items-center justify-center px-6">
            <div className="max-w-md rounded-2xl border border-green-800 bg-gray-900 p-8 text-center">
                <h1 className="text-2xl font-bold text-green-400">Welcome to PRO</h1>
                <p className="mt-3 text-sm text-gray-300">
                    Your subscription is active. You now have 400 reviews per day and up to 5,000 lines per review.
                </p>
                <Link
                    href="/"
                    className="mt-6 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold hover:bg-indigo-700 transition"
                >
                    Start Reviewing
                </Link>
            </div>
        </main>
    );
}
