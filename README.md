# Campus Energy Guard (`ciu-hackathon-26`)

Track 02 — Campus Energy (*Hack the Campus — Sustainable Campus 2030*).

Client-side **React (JavaScript) + Vite + Tailwind CSS** prototype using `localStorage` with deterministic seeded simulation data (no server required). Smart switches and sockets are assumed already installed; all rooms, sensors, power readings, and switch commands are **simulated**.

## Setup & Run

```bash
npm install
npm run dev
```

*(Optional)* Copy `.env.example` to `.env` only if you want to customize the local Ollama URL or model for plain-English anomaly explanations. Without Ollama running, explanations automatically fall back to labeled template text.

## Build & Lint

```bash
npm run build
npm run lint
npm run preview
```

## Service Layer (`src/services/`)

Screens (`src/pages/`, `src/components/`) import only from `src/services/dataService.js`:
- `src/services/config.js` — central assumptions and constants
- `src/services/dataService.js` — single entry point (stubbed simulation/control/finder until Furkan's modules land)
- `src/services/anomaly/` — deterministic Isolation Forest implementation (from scratch, no ML library)
- `src/services/explain/` — local Ollama `fetch` explanation with template fallback
- `src/services/impact/` — with vs without estimates and `Project_Summary.pdf` copy-ready texts

## License

Copyright © 2026 Campus Energy Guard Authors. **All Rights Reserved.**  
See [LICENSE](./LICENSE) for details. No permission is granted to copy, modify, distribute, or deploy this code without prior written consent.
