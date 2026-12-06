# StateSync Web — Websites That Resume Themselves

> Built with the **MERN Stack** (**MongoDB** + **Express** + **React** + **Node.js**) + **WebSockets**, **IndexedDB**, and **Vector-Clock CRDTs**.

Modern web applications lose working context whenever users switch devices, lose internet connectivity, close tabs, experience crashes, or return days later. **StateSync Web** captures and reconstructs a user's **complete operational state** — not just saved database records.

---

## Core Operational State Dimensions Captured

StateSync continuously captures fine-grained operations (`StateOp`) across **8 dimensions**:

1. **UI Position** — Canvas zoom (`canvasZoom`), pan (`canvasPan`), container scroll (`scrollTop` / `scrollLeft`), focused field.
2. **Unsaved Work** — Dirty dashboard title, data source, theme, widget coordinates (`x`, `y`, `w`, `h`), and metric edits with per-device attribution.
3. **Workflow Stage** — 5-stage Dashboard Builder pipeline (`Data Source` → `Canvas Layout` → `Metrics & Calculations` → `Permissions` → `Review & Publish`) plus per-stage checklist progress.
4. **Selected Components** — Selected widget ID, multi-selection, and active Inspector tab (`properties` / `data` / `style`).
5. **Temporary Calculations** — Uncommitted What-If simulator sliders (`growth`, `churn`, `budget`), live draft KPI formula expressions, and analyst scratchpad notes.
6. **Navigation State** — Active view tab, search query, category filter, and open/collapsed panels & Telemetry drawer.
7. **Permissions** — Share scope (`private`, `team`, `organization`, `public_link`), role capability matrix (`viewer`, `analyst`, `editor`, `admin`), and staged collaborator invites.
8. **Partially Completed Actions** — Mid-flight 3-step **Add Widget Wizard** form inputs & step index plus pre-publish sign-off checklist.

---

## Architecture

```
┌───────────────────────────┐         WebSocket (/ws) + REST         ┌────────────────────────────┐
│  React 19 + Vite Studio   │ ◄────────────────────────────────────► │  Node.js + Express + ws    │
│  • StateSyncClient        │                                        │  • SessionStore + Vector   │
│  • IndexedDB Outbox/Log   │         BroadcastChannel (Tabs)        │    Clock Conflict Engine   │
│  • Contextual Recovery UI │ ◄────────────────────────────────────► │  • Mongoose Models         │
└───────────────────────────┘                                        └──────────────┬─────────────┘
                                                                                    │
                                                                                    ▼
                                                                     ┌────────────────────────────┐
                                                                     │         MongoDB 8.2        │
                                                                     │  sessions / stateops /     │
                                                                     │  conflicts                 │
                                                                     └────────────────────────────┘
```

### Sync, Offline & Conflict Guarantees
- **Offline-First Persistence**: Every operational delta is written immediately to **IndexedDB** (`sessions`, `outbox`, `oplog`). Closing the tab or crashing the browser preserves 100% of unsaved edits and UI position.
- **Cross-Tab & Cross-Device Mesh**: Streams deltas over **WebSockets** (`/ws`) and local **BroadcastChannel** with automatic reconnect and idempotent `opId` replay.
- **Vector Clock Conflict Resolution**: Disjoint field edits auto-merge seamlessly; concurrent offline edits on the exact same field trigger an interactive **Side-by-Side Conflict Resolver** (`Keep Mine`, `Accept Peer`, or `Custom Merge`).
- **Contextual Recovery Brief**: Reopening on another device (via **QR Code** or **6-character Handoff Code**) synthesizes an exact recovery summary:
  > *"You were editing Q4 Revenue Command Center from Laptop A, at Stage 3: Metrics & Calculations, with X unsaved changes, Y temporary calculations, and 1 unfinished widget wizard."*

---

## Running Locally

### Prerequisites
- **Node.js** 20+
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or set `MONGO_URI` in `.env` — server also includes a graceful in-memory fallback if MongoDB is temporarily offline).

### Install & Run
```bash
npm install
cp .env.example .env
npm run dev
```
- **Frontend (React + Vite)**: http://localhost:5173
- **Backend (Express + WS)**: http://localhost:4000

### Build & Test
```bash
npm test       # Runs StateSync vector-clock, recovery brief, formula, and SessionStore tests
npm run build  # Production Vite bundle + full TypeScript check
```

---

## Hackathon Demo Walkthrough
1. **Capture Unsaved & Partial State**: Drag a widget, rename it, tweak a What-If slider in *Temp Calculations*, and open *Add Widget Wizard* stopping at Step 2.
2. **Offline Resilience**: Click **Go Offline** in the top bar, make edits, and open the **Telemetry** drawer to watch operations queue in the IndexedDB Outbox.
3. **Crash Test**: Click **Crash Test** (reloads browser mid-edit) — StateSync immediately presents the **Contextual Reconstruction Brief** and restores your exact workflow stage, scroll/zoom, and half-finished wizard.
4. **Cross-Device Handoff**: Click the **6-character Handoff Code / QR button** and click **Open Tablet B** (or scan with a phone on the same network) to watch Tablet B reconstruct your exact session.
5. **Conflict Resolution**: Click **Test Conflict** (or edit the same widget on two tabs while one is offline, then reconnect) to resolve concurrent edits side-by-side.
