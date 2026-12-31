<div align="center">

# 🧠⚡ AI Code Reviewer

**An intelligent, full-stack code reviewing platform built for students and developers.**  
Analyze your code for bugs, Big-O complexity, security vulnerabilities, and get AI-optimized rewrites — instantly.

[![Next.js](https://img.shields.io/badge/Next.js_16-black?style=flat&logo=next.js)](https://nextjs.org)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=node.js&logoColor=white)](https://nodejs.org)
[![Anthropic](https://img.shields.io/badge/Anthropic_API-191919?style=flat&logo=anthropic&logoColor=white)](https://anthropic.com)
[![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=flat&logo=stripe&logoColor=white)](https://stripe.com)
[![Tests](https://img.shields.io/badge/Tests-156_passing-brightgreen?style=flat&logo=vitest)](/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat)](LICENSE)

[Report Bug](https://github.com/lukeewarmcoder2/Ai-code-Reviewer/issues) · [Request Feature](https://github.com/lukeewarmcoder2/Ai-code-Reviewer/issues)

</div>

---

## 📖 Overview

AI Code Reviewer is a production-hardened SaaS platform powered by the **Anthropic Claude API** that delivers structured JSON code analysis across **Bugs**, **Complexity**, **Security**, **Clean Code**, and **Optimization** — adapting explanations for Beginner or Advanced developers.

Built with an **Express 5 REST API** backend and a **Next.js 16 (React 19)** workbench UI featuring live cyclomatic complexity telemetry, Big-O asymptotic growth curves, a 4-axis category radar plot, an exact LCS line diff, **Stripe** subscriptions, **NextAuth v5** OAuth, **Docker Compose**, and **156 automated tests**.

---

## 🚀 Features

| Feature | Description |
|---|---|
| 🤖 **AI Analysis Engine** | Claude-powered JSON-structured feedback on Bugs, Complexity, Security & Optimization (with fallback model & retry) |
| 🎭 **Dual Mode** | Adapts explanations for Beginner vs. Advanced developers |
| 🖊️ **Monaco Workbench** | In-browser editor with live cyclomatic complexity, nesting, `⌈chars/4⌉` tokens, UTF-8 bytes, and `Ctrl/⌘ + Enter` submit |
| 📊 **Analytical Dashboard** | Quality Score ring + grade, 4-axis radar, Big-O SVG growth curves, exact LCS diff (`Copy` + `Apply`), and key-free Demo Preview |
| 💳 **Stripe Monetization** | Free tier: 5 reviews/day · 300 LOC cap · PRO: 400 reviews/day · 5,000 LOC cap + history & rewrites |
| 🔐 **Auth & RBAC** | GitHub & Google OAuth (NextAuth v5), constant-time `INTERNAL_API_KEY`, dedicated `ADMIN_API_KEY`, isolated per-user rate limits |
| 🧪 **Tested & CI-Verified** | 156 automated Vitest cases + GitHub Actions CI on Node 22 |
| 🐳 **Docker Ready** | Multi-stage `node:22-slim` Dockerfiles, runtime Drizzle migrator, shared SQLite WAL volume, and `/ready` healthcheck |

---

## 🛠️ Tech Stack

**Frontend**
- [Next.js 16](https://nextjs.org) (App Router, standalone output)
- React 19 · Tailwind CSS v4 · Framer Motion · Lucide Icons
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)
- NextAuth.js (Auth.js v5)

**Backend**
- Node.js · Express 5 · TypeScript
- Better-SQLite3 · Drizzle ORM (runtime migrator)
- Zod (schema validation)
- Vitest · Supertest (testing)

**Services & Ops**
- [Anthropic Claude API](https://anthropic.com)
- [Stripe](https://stripe.com) — Checkout & Webhooks (full subscription lifecycle)
- Docker Compose · GitHub Actions CI

---

## ⚙️ Getting Started

### Prerequisites

- Node.js `v20+` (`v22` LTS recommended, matching CI/Docker) — or Docker Compose
- Anthropic API Key (`sk-ant-***`) for live reviews
- Stripe Test API Keys (optional, for billing)
- GitHub / Google OAuth credentials (optional, for NextAuth sign-in)

### Installation

```bash
# Backend dependencies
npm install

# Frontend dependencies
cd frontend && npm install
```

### Environment Variables

Copy `.env.example` → `.env` and `frontend/.env.example` → `frontend/.env.local`. Both `.env` and `frontend/.env.local` are gitignored.

| Variable | Location | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | backend `.env` | Claude API key |
| `INTERNAL_API_KEY` | both | Shared 64-char hex proxy auth key (fail-closed) |
| `ADMIN_API_KEY` | backend `.env` | Dedicated key for `GET /api/admin/stats` (fail-closed) |
| `STRIPE_SECRET_KEY` | backend `.env` | Stripe secret key (optional) |
| `STRIPE_PRO_PRICE_ID` | backend `.env` | Stripe recurring price ID (optional) |
| `STRIPE_WEBHOOK_SECRET` | backend `.env` | Stripe webhook signing secret (optional) |
| `AUTH_SECRET` | frontend / compose | Auth.js v5 session secret |
| `GITHUB_CLIENT_ID/SECRET` | frontend / compose | GitHub OAuth credentials (optional) |
| `GOOGLE_CLIENT_ID/SECRET` | frontend / compose | Google OAuth credentials (optional) |
| `DATABASE_URL` | both | Shared SQLite file path (default `../data/reviews.db` / `/data/reviews.db`) |

### Running Locally

```bash
# Express backend (Port 3001)
npm run db:migrate
npm run dev

# Next.js frontend (Port 3000)
cd frontend && npm run dev
```

Or run both services with a shared SQLite volume via Docker Compose:

```bash
docker compose up --build -d
```

App runs at **[http://localhost:3000](http://localhost:3000)**.

### Running Tests & Checks

```bash
# Backend
npm run build
npm test

# Frontend
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

> 156 passing tests covering Claude retries/fallbacks, Zod boundaries, sliding-window rate limits, hash injectivity, DB persistence, analytics, auth/RBAC truth tables, `/ready` probes, history isolation, and signed Stripe webhook lifecycles.

---

## 📐 Architecture

```text
├── src/                     # Express 5 backend (Port 3001)
│   ├── config/              # Plan limits (FREE: 5/day, PRO: 400/day)
│   ├── controllers/         # Review & admin handlers
│   ├── db/                  # Drizzle schema, repositories & runtime migrator
│   ├── middleware/          # Auth (INTERNAL/ADMIN keys), rate limiter, Zod validation
│   ├── routes/              # /api/review, /api/history, /api/stripe
│   ├── services/            # Claude AI client, prompt modes, JSON extraction
│   └── utils/               # Constants, logger, response helpers
├── tests/                   # 8 Vitest + Supertest suites (156 tests)
├── drizzle/                 # SQLite migrations (0000 → 0002)
├── frontend/                # Next.js 16 App Router (Port 3000)
│   ├── app/                 # /, /pricing, /success, /cancel & API proxies
│   ├── components/          # Monaco editor, ResultsTabs (charts/diff), Navbar, Footer
│   └── lib/                 # Auth config, metrics/Big-O/LCS engine, demo preview
├── Dockerfile               # Backend multi-stage node:22-slim image
├── frontend/Dockerfile      # Frontend standalone node:22-slim image
└── docker-compose.yml       # Shared SQLite WAL volume & healthchecks
```

---

## 💳 Pricing Tiers

| | Free | PRO (`$9/mo`) |
|---|:---:|:---:|
| Reviews / day | 5 | 400 |
| Max lines of code | 300 | 5,000 |
| Max payload size | 50,000 chars | 50,000 chars |
| Bug, Complexity & Security analysis | ✅ | ✅ |
| Big-O curves, LCS diff & Dual Mode | ✅ | ✅ |
| Saved review history | ❌ | ✅ |

---

## 🗺️ Roadmap

- [ ] Multi-language support (Rust, Go, C)
- [ ] GitHub repo integration (review on push)
- [ ] Team workspaces & Postgres/Redis horizontal scaling
- [ ] VS Code extension
- [ ] Dedicated review history timeline UI

---

## 🤝 Contributing

PRs are welcome. For major changes, open an issue first.

```bash
git checkout -b feature/your-feature
git commit -m "feat: your feature description"
git push origin feature/your-feature
```

---

## 📄 License

MIT © [lukeewarmcoder2](https://github.com/lukeewarmcoder2)

---

<div align="center">
Built with 🛠️ &amp; ❤️ as an AI-powered SaaS platform
</div>
