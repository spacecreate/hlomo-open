# Sovereign OS — Dashboard

A React + Vite frontend dashboard for the Sovereign OS platform. Connects to Firebase (Firestore + Auth) and serves as the control surface for the Hlomo system pipeline.

## Modules

| Module | Description |
|---|---|
| `Login` | Firebase Authentication (email/password) |
| `Dashboard` | Main command view and system status |
| `Knowledge` | Knowledge base viewer and editor |
| `Memory` | Persistent memory log interface |
| `Bazaar` | Marketplace / resource management view |
| `Archive` | Historical records and conversation archive |

## Tech Stack

- **React 18** via [Vite](https://vite.dev)
- **Firebase** — Firestore, Auth
- **Vite** build tooling with HMR

## Getting Started

```bash
npm install
npm run dev
```

## Build for Production

```bash
npm run build
```

Output is written to `dist/`.

## Architecture Notes

- Backend lives in the `hlomo-main` workspace (Firebase Cloud Functions, CommonJS).
- This frontend workspace is UI-only — no `fs` writes, no server logic.
- Module system: ESM (`import`/`export`) on the frontend; CommonJS (`require`) on the backend.

## Repository

`https://github.com/spacecreate/dashboard.git`  
Branch: `main`
