"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Code2, Sparkles } from "lucide-react";
import { clsx } from "clsx";

const NAV_LINKS = [
    { href: "/", label: "Workbench" },
    { href: "/pricing", label: "Pricing" },
];

export default function Navbar() {
    const pathname = usePathname();

    return (
        <header className="sticky top-0 z-40 border-b border-slate-400/10 bg-[#05070b]/80 backdrop-blur-xl">
            <nav className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
                <Link
                    href="/"
                    className="group flex items-center gap-3 rounded-lg text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-400/30 bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25 transition duration-200 group-hover:scale-105">
                        <Code2 className="h-4 w-4 text-white" />
                    </span>
                    <div className="flex flex-col leading-tight">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold tracking-tight sm:text-[15px]">
                                AI Code Reviewer
                            </span>
                            <span className="hidden rounded border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300 md:inline">
                                v1.0
                            </span>
                        </div>
                        <span className="hidden text-[11px] text-slate-400 sm:inline">
                            Complexity · Security · Correctness
                        </span>
                    </div>
                </Link>

                <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-lg border border-slate-400/15 bg-slate-900/70 p-0.5">
                        {NAV_LINKS.map((link) => {
                            const active = pathname === link.href;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className={clsx(
                                        "rounded-md px-3 py-1.5 text-xs font-medium transition sm:text-[13px]",
                                        active
                                            ? "bg-slate-800 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                                            : "text-slate-400 hover:text-slate-100"
                                    )}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                    </div>

                    <div className="hidden h-5 w-px bg-slate-800 sm:block" aria-hidden="true" />

                    <Link
                        href="/pricing"
                        className="hidden items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:bg-indigo-500 sm:inline-flex sm:text-[13px]"
                    >
                        <Sparkles className="h-3.5 w-3.5" />
                        Upgrade
                    </Link>

                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- API auth route requires full navigation */}
                    <a
                        href="/api/auth/signin"
                        className="rounded-lg border border-slate-400/20 bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-400/35 hover:bg-slate-800 sm:text-[13px]"
                    >
                        Sign In
                    </a>
                </div>
            </nav>
        </header>
    );
}
