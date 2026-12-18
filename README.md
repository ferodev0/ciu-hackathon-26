# CIU Hackathon 2026 (`ciu-hackathon-26`)

Blank **React (JavaScript) + Vite + Tailwind CSS + SQLite (Express + `better-sqlite3`)** starter skeleton.

## Prerequisites

- Node.js (v20+ recommended)
- npm

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the example environment file (optional — defaults work out of the box):
   ```bash
   cp .env.example .env
   ```

## Running Locally

Start both the Vite frontend and Express + SQLite backend together:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:client   # Vite dev server (proxies /api -> http://localhost:3001)
npm run dev:server   # Express + SQLite API on http://localhost:3001
```

Health check endpoint:

```text
GET http://localhost:3001/api/health
```

## Production Build

```bash
npm run build
npm run preview
```

## Project Structure

- `src/pages/` — page components (lane boundary for teammates)
- `src/services/` — frontend API helpers (starts with `api.js` health check)
- `server/db.js` — SQLite connection (WAL mode, foreign keys ON, no domain tables yet)
- `server/index.js` — minimal Express server with `GET /api/health`
