import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { resolve } from "node:path";
import Database from "better-sqlite3";

const UPSTREAM_TIMEOUT_MS = 90_000;

export async function POST(req: Request) {
    try {
        const session = await auth();

        if (!session?.user?.email) {
            return NextResponse.json(
                { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized. Please log in." } },
                { status: 401 }
            );
        }

        // Get user's plan directly from SQLite (always close handle in finally)
        const dbPath = process.env.DATABASE_URL || resolve(process.cwd(), "..", "data", "reviews.db");
        let plan = "FREE";
        let sqlite: Database.Database | null = null;
        try {
            sqlite = new Database(dbPath, { readonly: true });
            const row = sqlite
                .prepare("SELECT plan FROM users WHERE email = ?")
                .get(session.user.email) as { plan: string } | undefined;
            plan = row?.plan === "PRO" ? "PRO" : "FREE";
        } finally {
            sqlite?.close();
        }

        const body = await req.json();

        // Proxy to Express backend internally
        const backendUrl = process.env.API_URL || "http://localhost:3001/api/review";
        const internalKey = process.env.INTERNAL_API_KEY?.trim();
        if (!internalKey) {
            return NextResponse.json(
                { success: false, error: { code: "CONFIG_ERROR", message: "Server misconfiguration: INTERNAL_API_KEY is not set." } },
                { status: 500 }
            );
        }

        // Forward user identity for isolated per-user rate limiting and history
        const userId = session.user.id || session.user.email;
        const forwardedFor = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

        const backendRes = await fetch(backendUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${internalKey}`,
                "X-Override-Plan": plan,
                "X-User-Id": userId,
                "X-Forwarded-For": forwardedFor,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });

        const data = await backendRes.json();
        return NextResponse.json(data, { status: backendRes.status });
    } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
            return NextResponse.json(
                { success: false, error: { code: "UPSTREAM_TIMEOUT", message: "The review request timed out. Please try again." } },
                { status: 504 }
            );
        }
        return NextResponse.json(
            { success: false, error: { code: "INTERNAL_ERROR", message: "Internal Server Error" } },
            { status: 500 }
        );
    }
}
