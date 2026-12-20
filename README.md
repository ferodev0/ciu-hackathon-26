# Campus Energy Guard

**Save energy on campus. Never lock a student out.**

Campus Energy Guard is a simulated prototype for the *Campus Energy* track of the CIU Inter-University Hackathon 2026, built by team **EUL Mouflons**. Empty rooms are stepped down in stages instead of being cut off, students can find a free study room in seconds, and facilities staff can see what the savings mean.

> Everything in the app is **simulated**. Rooms, sensors, power readings and switch commands are generated locally with a fixed random seed. No real devices are controlled, and no personal data is collected.

**Live demo:** https://campus-energy-guard.vercel.app

## What it does

| Feature | What you get |
| --- | --- |
| **Staged control** | An empty room warns after 10 min, reduces after 15 min and switches off after 20 min. Projectors cool down to standby first. If the controller fails, devices stay on. |
| **Stay button** | Anyone inside can keep a room on for 15, 30, 60 or 120 minutes. There is no open-ended option. |
| **Student finder** | Pick a break length and a starting building. You get open study rooms you can walk to (walking time is at most half the break), preferring rooms that are already occupied so empty ones stay off. |
| **Anomaly alerts** | An Isolation Forest, written from scratch with no ML library, flags unusual power use and sensor mismatches. Staff can acknowledge alerts. |
| **Impact view** | A with/without comparison of energy and CO2e, with every assumption labelled as an estimate. |
| **Ask AI** | A grounded assistant answers questions from the live simulated data. It answers in English or Turkish, with no model or network needed. |
| **Crisis demo** | One click simulates an energy or sensor fault so you can watch detection and the explanation. |

Two roles (facilities staff and student), a light/dark theme and a Turkish/English switch are built in.

## Privacy by design

- The door counter is just a number. Wi-Fi is an anonymous device count per room.
- No names, accounts or MAC addresses are used anywhere.
- The optional language model runs on a local machine, so nothing is sent to an outside service.

## Tech

- React 19, Vite and Tailwind CSS v4, in plain JavaScript
- No backend. State lives in `localStorage` and the simulation is deterministic.
- No router, i18n or ML packages: hash routing, translations and the Isolation Forest are written in this repo.
- Optional local [Ollama](https://ollama.com) model for friendlier alert wording. Without it, labelled template text is used.

## Run it locally

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

```bash
npm run build     # production build into dist/
npm run preview   # serve the production build
npm run lint      # oxlint
```

### Optional: local language model

The dev server looks for Ollama at `http://localhost:11434` and falls back to template text if it is not running. It stops retrying after the first failure. To change the model or address, copy `.env.example` to `.env`:

| Variable | Meaning |
| --- | --- |
| `VITE_OLLAMA_URL` | Ollama address. A production build only contacts Ollama if this is set. |
| `VITE_OLLAMA_MODEL` | Model name (default `qwen2.5:0.5b`). |
| `VITE_OLLAMA_DISABLED` | Set to `true` to skip Ollama in the dev server. |
| `VITE_SITE_URL` | Public site address for the link-preview card (Vercel sets this automatically). |

The deployed site never contacts Ollama, so the browser console stays clean.

## Pages and links

The address is the single source of truth, so refresh, the back button and shared links all work:

| Address | Screen |
| --- | --- |
| `/#/` | Landing page |
| `/#/start` | Choose a role |
| `/#/staff/dashboard`, `alerts`, `impact`, `room`, `finder` | Staff screens |
| `/#/student/finder`, `room` | Student screens |

## Project layout

```
src/
  pages/        Landing, role gate, app shell and the five screens
  components/   UI pieces, hash router, i18n (EN/TR), theme, shared helpers
  services/
    config.js       every assumption and threshold in one place
    dataService.js  the single entry point the screens use
    simulation/     seeded rooms, sensors and the clock
    control/        staged shutoff, occupancy cross-check, Stay
    finder/         student room ranking
    anomaly/        Isolation Forest and anomaly detection
    explain/        alert explanations and the grounded Ask AI
    impact/         with/without savings estimates
public/         favicon and the share-card image
```

Screens only import from `src/services/dataService.js`. All numbers shown in the UI come from `config.js`, so changing an assumption changes it everywhere.

## Assumptions to know

These are prototype assumptions and are shown in the app as estimates:

- Grid emission factor of 0.5 kg CO2e per kWh
- One Wi-Fi person is roughly 1.5 devices, and the counters are flagged when they disagree by 2 or more people
- A normal day is 10 open hours and an exam week day is 16
- The assistant's own server is assumed to draw 50 W on renewable energy (unverified)

## Team

**EUL Mouflons**

| Who | Worked on |
| --- | --- |
| Ferhat Cemoğlu | Service layer and app wiring, anomaly detection and alert explanations, the Ask AI assistant, impact estimates |
| Sinem Birinci | UI/UX: landing page and animated building, all five screens, light/dark theme, Turkish/English support, hash routing, share card |
| Furkan Akdağ | Simulation engine and seed data, staged control, Stay override, student finder |
