import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const CHECKOUT_TIMEOUT_MS = 15_000;

export async function POST() {
    try {
        const session = await auth();

        if (!session?.user?.id) {
            return NextResponse.json(
                { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized. Please log in first." } },
                { status: 401 }
            );
        }

        // Resolve Express checkout URL safely from API_URL origin
        const configuredApiUrl = process.env.API_URL || "http://localhost:3001/api/review";
        const backendUrl = new URL("/api/stripe/checkout", configuredApiUrl).toString();
        const internalKey = process.env.INTERNAL_API_KEY?.trim();
        if (!internalKey) {
            return NextResponse.json(
                { success: false, error: { code: "CONFIG_ERROR", message: "Server misconfiguration: INTERNAL_API_KEY is not set." } },
                { status: 500 }
            );
        }

        const backendRes = await fetch(backendUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${internalKey}`,
                "X-User-Id": session.user.id,
            },
            body: JSON.stringify({ userId: session.user.id }),
            signal: AbortSignal.timeout(CHECKOUT_TIMEOUT_MS),
        });

        const data = await backendRes.json();
        return NextResponse.json(data, { status: backendRes.status });
    } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
            return NextResponse.json(
                { success: false, error: { code: "UPSTREAM_TIMEOUT", message: "Checkout service timed out. Please try again." } },
                { status: 504 }
            );
        }
        return NextResponse.json(
            { success: false, error: { code: "INTERNAL_ERROR", message: "Internal Server Error" } },
            { status: 500 }
        );
    }
}
