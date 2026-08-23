<p align="center">
  <img src="public/kanso-logo.svg" width="80" height="80" alt="Kanso Logo" />
</p>

<h1 align="center">Kanso (簡素)</h1>

<p align="center">
  <em>Local-First, Distraction-Free Eisenhower Priority Workspace.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Dexie.js-IndexedDB-f59e0b?style=flat-square" alt="Dexie.js" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/License-MIT-emerald?style=flat-square" alt="License: MIT" />
</p>

---

## 1. Overview & Philosophy

**Kanso** is a zero-latency, offline-first React task management progressive web application (PWA) engineered around the Eisenhower Decision Matrix. Designed for deep work and high-clarity execution, Kanso eliminates the cognitive overhead of traditional bloated project management software by providing an immediate, keyboard-first priority canvas.

The name derives from **Kanso** (*簡素*), the Japanese aesthetic Zen principle centered on simplicity, clarity, and the deliberate elimination of the non-essential. In Kanso, there are no streaks, gamification loops, or cloud synchronizations competing for attention—only the signal of what truly matters.

---

## 2. Why Local-First & Dexie.js

### Architectural Rationales

Modern web applications frequently default to remote servers for data persistence, incurring network round-trips, login friction, and privacy compromises. Kanso is architected from the ground up as a **100% Client-Side, Local-First** system:

- **Absolute Privacy & Data Ownership:** All profiles, collections, and matrix items are stored exclusively on your device. No telemetry, third-party analytics, or external servers ever receive your data.
- **Zero Latency (<16ms Updates):** State mutations occur synchronously within the local runtime, ensuring sub-frame interactions and immediate visual feedback without spinning network loaders.
- **Resilient Offline Continuity:** Full PWA precaching and native service workers allow seamless offline functionality across desktop and mobile devices.

### Dexie.js (IndexedDB) vs. LocalStorage

| Metric / Capability | `window.localStorage` | Kanso Architecture with **Dexie.js (IndexedDB)** |
|:---|:---|:---|
| **I/O Performance** | Synchronous, main-thread blocking | Non-blocking asynchronous I/O via native transactions |
| **Storage Capacity** | Strict ~5MB quota | Hundreds of megabytes / gigabytes (Quota Storage API) |
| **Data Querying** | String serialization (`JSON.parse` / `JSON.stringify`) | Declarative compound B-tree indexing (`[profileId+quadrant]`) |
| **Reactivity** | Manual polling or ad-hoc custom events | Direct reactive subscription layer via `useLiveQuery` |

---

## 3. Why the Eisenhower Matrix (The Science of Prioritization)

### Cognitive Model

The Eisenhower Matrix divides tasks across two distinct dimensions—**Urgency** and **Importance**—yielding four operational quadrants:

1. **Q1: Do First (Urgent & Important):** Crises, hard-deadline deliverables, and immediate blockers.
2. **Q2: Schedule (Not Urgent & Important):** Proactive strategy, system design, skill development, and health.
3. **Q3: Delegate (Urgent & Not Important):** Interruptions, reactive requests, and delegateable overhead.
4. **Q4: Backlog (Not Urgent & Not Important):** Non-critical backlog ideas, noise, and low-leverage activities.

```
                  URGENT                      NOT URGENT
         ┌───────────────────────────┬───────────────────────────┐
         │       Q1: DO FIRST        │       Q2: SCHEDULE        │
         │   Urgent & Important      │  Not Urgent & Important   │
IMPORTANT│   • Hard Deadlines        │  • Strategic Planning     │
         │   • Critical Blockers     │  • Deep Work & Health     │
         ├───────────────────────────┼───────────────────────────┤
      NOT│       Q3: DELEGATE        │        Q4: BACKLOG        │
IMPORTANT│  Urgent & Not Important   │ Not Urgent & Not Important│
         │   • Interruptions         │  • Low-Leverage Tasks     │
         │   • Administrative Ops    │  • Parking Lot Ideas      │
         └───────────────────────────┴───────────────────────────┘
```

### Theoretical Foundation & Behavioral Science

Kanso is built on the intersection of cognitive psychology and executive decision-making:

- **The Mere Urgency Effect:** Behavioral research demonstrates that human attention defaults to urgent tasks over important ones, even when the important tasks offer significantly higher long-term payoff.  
  *Reference:* Zhu, M., Yang, Y., & Hsee, C. K. (2018). *Journal of Consumer Research*. [https://doi.org/10.1093/jcr/ucy008](https://doi.org/10.1093/jcr/ucy008)

- **Eisenhower's Principle of Priority:** Introduced during Dwight D. Eisenhower's 1954 Address to the World Council of Churches: *"I have two kinds of problems, the urgent and the important. The urgent are not important, and the important are never urgent."*  
  *Archival Transcript:* [The American Presidency Project (UC Santa Barbara)](https://www.presidency.ucsb.edu/documents/address-the-second-assembly-the-world-council-churches-evanston-illinois)

- **HCI Pre-Attentive Visual Processing:** Kanso uses full-perimeter quadrant border accents and distinct chromatic anchors (Rose `#f43f5e`, Sky `#38bdf8`, Amber `#f59e0b`, Zinc `#71717a`) to leverage the **Gestalt Law of Common Region**, allowing users to visually group and triage priority spaces in under 50ms without reading text labels.

---

## 4. Key Features

- ⚡ **Fluid Drag-and-Drop:** Intuitive cross-quadrant triage powered by `@dnd-kit/core` with collision detection and keyboard sorting.
- 🎯 **Keyboard-First Workflow:**
  - `C`: Instant Quick Add Task modal.
  - `Cmd+K` / `Ctrl+K`: Global Spotlight & Command Palette (`cmdk`).
  - `[`: Toggle navigation rail collapse/expand.
  - `1` – `4`: Quick add targeted to specific quadrants.
  - `Esc`: Dismiss active dialogs and drawers.
- 🏢 **Multi-Profile Workspaces:** Isolate tasks between `Work`, `Personal`, and custom workspaces with zero cross-contamination.
- 📊 **Real-Time Velocity & Energy Analytics:** Slide-out drawer delivering a 7-day rolling velocity chart, quadrant distribution insights, and a completed task archive with 1-click restore.
- 💾 **Transparent Data Portability:** Export single workspace or full-instance backups in Schema v2 JSON or formatted Markdown checklists. Imports are validated through strict Zod schemas.
- 🛡️ **Storage Eviction Safeguards:** Web Storage Quota API integration reporting live disk utilization with persistence request capabilities.

---

## 5. Tech Stack

| Layer | Technology | Purpose |
|:---|:---|:---|
| **UI Framework** | [React 19](https://react.dev/) | Concurrent rendering, compiler optimizations, and modern hooks |
| **Language** | [TypeScript 5.8](https://www.typescriptlang.org/) | End-to-end type safety, strict null checking, and schema inference |
| **Local Database** | [Dexie.js 4](https://dexie.org/) | IndexedDB wrapper providing reactive live queries and compound indexing |
| **Schema Validation**| [Zod](https://zod.dev/) | Runtime validation for imports, backups, and entity integrity |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) | High-performance utility-first styling with zinc/neutral dark palette |
| **Drag & Drop** | [@dnd-kit](https://dndkit.com/) | Accessible, performant matrix drag-and-drop interactions |
| **Motion** | [Framer Motion](https://www.framer.com/motion/) | Spring-based layout animations, slide drawers, and modal transitions |
| **Command Menu** | [cmdk](https://cmdk.paco.me/) | Unstyled, accessible React command palette component |
| **Icons** | [Lucide React](https://lucide.dev/) | Clean, consistent UI iconography |
| **Build & Test** | [Vite 6](https://vite.dev/) + [Vitest](https://vitest.dev/) | Sub-second HMR dev server and fast unit test runner |

---

## 6. Getting Started

### Prerequisites

- **Node.js**: `v18.0.0` or higher
- **npm**: `v9.0.0` or higher

### Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/kanso-app.git
   cd kanso-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

4. **Execute unit tests:**
   ```bash
   npm test
   ```

5. **Typecheck and compile production build:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## 7. License

Distributed under the **MIT License**. See `LICENSE` for more information.

