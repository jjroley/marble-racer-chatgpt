# Marble Racer — ChatGPT edition

An independent mobile-first spectator marble-racing prototype. Milestone 1: a five-marble race on an 88 metre version of Sunset Speedway.

## Run locally

```sh
npm ci
npm run dev
npm test
npm run build
```

Vite + TypeScript, Three.js rendering, deterministic Rapier physics with a fixed 1/120s timestep. Track geometry and simulation are separate from rendering. A software-projected fallback supports browsers without WebGL. Use `?seed=42` for a reproducible race. Watching, skipping, headless simulation and replay use the same deterministic engine. The prototype displays official placements, times, points and rescue counts.

The GitHub Actions workflow runs tests, builds and deploys to Pages on push to main. Enable GitHub Actions as the Pages source in repository settings.

Milestone 1 is for feedback on racing feel, before adding the longer track, PWA, persistence, league stats, or shared leagues. No reference implementation was used.
