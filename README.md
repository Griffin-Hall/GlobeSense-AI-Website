# GlobeSense

**Live: [griffin-hall.github.io/GlobeSense-AI-Website](https://griffin-hall.github.io/GlobeSense-AI-Website/)** · **[Watch the 67-second demo](docs/demo.mp4)**

![GlobeSense home page](docs/home.png)

- Describe your trip in plain English ("warm beach vacation under $100/day in July") and GlobeSense ranks 255 destinations by weather, budget, safety and vibe.
- Every destination has a monthly weather chart, the best months to visit, daily budgets, a trip cost estimate, a city guide and similar places.
- Compare up to four destinations side by side with quick verdicts, or pick a month to see where the weather is best.

![Search results for a plain-English query](docs/search.png)

## How search works

Most searches never call an AI model. A rules-based parser pulls budget, month, temperature and trip style out of the query, and a weighted scoring engine ranks every destination from data stored in Postgres. An LLM is only used as a backup for queries the parser can't read, and for the free-form chat on destination and compare pages. City guides and quick-prompt answers were written ahead of time, so they load instantly.

![Destination page with monthly weather and budget](docs/destination.png)

## Features
- Plain-English search with a "we understood your query" breakdown and match scores per factor
- 255 destinations with weather by month, best time to visit, safety score and budget tiers
- Destination assistant with instant answers to common questions
- Compare page with side-by-side data, quick verdicts and an AI compare agent
- "When to go" page: destinations ranked by how pleasant they are in a chosen month, filterable by interest
- Optional sign-in (Clerk) to save trips and preferences
- Safeguards on the server's AI key: per-IP rate limits, a daily cap and message length limits

## Tech Stack
- Frontend: React, TypeScript, Vite, Tailwind CSS, Framer Motion (GitHub Pages)
- Backend: Node.js, Express, TypeScript, Prisma, Zod (Render)
- Database: PostgreSQL on Neon
- AI: any OpenAI-compatible API, with local Ollama as an option
- Monorepo with pnpm workspaces: `packages/client`, `packages/server`, `packages/shared`

## Local Development

Prerequisites: Node.js 20.9+, pnpm, and a PostgreSQL database.

```bash
pnpm install

# Server settings: copy and fill in (DATABASE_URL is required; AI and Clerk keys are optional)
cp packages/server/.env.example packages/server/.env
# Client settings: VITE_API_URL=http://localhost:3001/api
cp packages/client/.env.example packages/client/.env

pnpm --filter server db:push
pnpm --filter server db:seed

pnpm dev
```

Tests: `pnpm --filter server test`. Type checks: `pnpm typecheck`.

## API
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/search` | Plain-English search, returns ranked matches |
| GET | `/api/destinations` | List destinations |
| GET | `/api/destinations/:id` | One destination with guide and weather |
| GET | `/api/destinations/:id/similar` | Similar destinations |
| GET | `/api/destinations/best-in/:month` | Best destinations for a month |
| POST | `/api/ai/chat` | Destination assistant |
| POST | `/api/ai/compare` | Compare agent |
