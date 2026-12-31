import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

// Connect to the shared SQLite database used by the Express backend
const dbPath = process.env.DATABASE_URL || resolve(process.cwd(), "..", "data", "reviews.db");
if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
}
const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
const db = drizzle(sqlite);

export const { handlers, auth, signIn, signOut } = NextAuth({
    adapter: DrizzleAdapter(db),
    providers: [
        GitHub({
            clientId: process.env.GITHUB_CLIENT_ID!,
            clientSecret: process.env.GITHUB_CLIENT_SECRET!,
        }),
        Google({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        }),
    ],
    session: {
        strategy: "jwt",
    },
    callbacks: {
        jwt({ token, user }) {
            if (user?.id) token.id = user.id;
            return token;
        },
        session({ session, token }) {
            if (session.user) {
                const resolvedId = (typeof token.id === "string" && token.id) || token.sub;
                if (resolvedId) session.user.id = resolvedId;
            }
            return session;
        },
    },
});
