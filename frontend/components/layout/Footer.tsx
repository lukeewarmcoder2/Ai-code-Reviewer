import Link from "next/link";

export default function Footer() {
    return (
        <footer className="mt-auto border-t border-slate-800/80 bg-[#07090e]/60">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6">
                <p>Built with Next.js, Express, SQLite &amp; Claude AI.</p>
                <div className="flex items-center gap-4">
                    <Link href="/" className="transition hover:text-slate-300">
                        Editor
                    </Link>
                    <Link href="/pricing" className="transition hover:text-slate-300">
                        Pricing
                    </Link>
                    <a
                        href="https://github.com/lukeewarmcoder2/Ai-code-Reviewer"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-400 transition hover:text-indigo-300"
                    >
                        GitHub
                    </a>
                </div>
            </div>
        </footer>
    );
}
