<p align="center">
  <img src="public/kanso-logo.svg" width="80" height="80" alt="Kanso logo" />
</p>

<h1 align="center">Kanso (簡素)</h1>

<p align="center">
  <em>Local-First, Distraction-Free Eisenhower Priority Workspace.</em>
</p>

<p align="center">
  <a href="https://github.com/naimr02/kanso/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/naimr02/kanso/ci.yml?branch=main&style=flat-square&logo=githubactions&logoColor=white&label=CI" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Dexie.js-4-f59e0b?style=flat-square" alt="Dexie.js 4" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <a href="https://kanso-bice.vercel.app">Live app</a> ·
  <a href="docs/markdown-format.md">Markdown format</a> ·
  <a href="LICENSE">License</a>
</p>

<img src="docs/screenshot.png" width="100%" alt="Kanso with sample tasks in the Do First, Schedule, Delegate and Backlog quadrants, and a sidebar listing collections." />

---

## 1. Overview & Philosophy

**Kanso** is a local-first progressive web app built around the Eisenhower matrix. Tasks go into four quadrants by urgency and importance, and everything stays in your browser: no account, no server, no tracking.

The name comes from *kanso* (簡素), the Zen aesthetic principle of simplicity: clarity reached by leaving out what is not essential. Kanso is one screen that you can drive entirely from the keyboard, without streaks, scores or notifications.

---

## 2. Why Local-First & Dexie.js

### Architectural Rationale

- **Privacy and data ownership:** workspaces, collections and tasks are stored only on your device, and nothing is loaded from another server. You can export all of it as JSON or Markdown.
- **Local, transactional writes:** a change never waits for a network. Repositories validate each record with Zod and write in IndexedDB transactions, so an operation is saved completely or not at all.
- **Offline continuity:** a service worker stores the whole app, including its font and icons. A new version waits until you accept "Update available", so an open form is never lost.

### Architecture

```mermaid
flowchart LR
  UI["React components"] -->|"actions"| Repo["Repositories<br>validate with Zod"]
  Repo -->|"transactions"| DB[("IndexedDB<br>through Dexie")]
  DB -->|"useLiveQuery"| UI
  Files["JSON and Markdown files"] <-->|"parse, preview, apply"| Backup["Backup<br>validate with Zod"]
  Backup <--> Repo
  SW["Service worker"] -->|"cached app, font and icons"| UI
```

| Folder | Contents |
|:---|:---|
| `src/db` | Schemas, migrations and repositories, which make every write |
| `src/backup` | JSON and Markdown export, import and preview |
| `src/shortcuts` | Shortcut registry and dispatcher |
| `src/components`, `src/hooks` | Interface and live queries |
| `src/lib`, `src/state` | Dates, reordering, and which dialog is open |
| `e2e` | Playwright tests |

### Dexie.js (IndexedDB) vs. LocalStorage

| Capability | `window.localStorage` | Kanso with **Dexie.js (IndexedDB)** |
|:---|:---|:---|
| **I/O** | Synchronous, blocks the main thread | Asynchronous, in transactions |
| **Capacity** | About 5 MB per site | A share of the disk, set by the browser |
| **Querying** | Strings, parsed as a whole with `JSON.parse` | Compound indexes such as `[profileId+quadrant+order]` |
| **Reactivity** | `storage` events, in other tabs only | `useLiveQuery`, in every open tab |

### Trade-offs

- There is no sync. Each browser has its own data, and a JSON backup is the way to move it.
- Clearing site data deletes your tasks. Settings can ask the browser to keep them when the disk is nearly full, but only a backup protects you fully.
- `@dnd-kit/react` has not reached 1.0, so its version is pinned and the ordering logic does not depend on it.

---

## 3. Why the Eisenhower Matrix

### Cognitive Model

The matrix sorts tasks by two separate questions, whether they are **urgent** and whether they are **important**:

1. **Q1: Do First (Urgent & Important):** crises, hard deadlines and immediate blockers.
2. **Q2: Schedule (Not Urgent & Important):** planning, deep work, learning and health.
3. **Q3: Delegate (Urgent & Not Important):** interruptions and requests that someone else could handle.
4. **Q4: Backlog (Not Urgent & Not Important):** ideas and low-value tasks that can wait.

```
                   URGENT                     NOT URGENT
          ┌───────────────────────────┬───────────────────────────┐
          │       Q1: DO FIRST        │       Q2: SCHEDULE        │
          │    Urgent & Important     │  Not Urgent & Important   │
IMPORTANT │  • Hard deadlines         │  • Strategic planning     │
          │  • Critical blockers      │  • Deep work & health     │
          ├───────────────────────────┼───────────────────────────┤
          │       Q3: DELEGATE        │        Q4: BACKLOG        │
NOT       │  Urgent & Not Important   │ Not Urgent & Not Important│
IMPORTANT │  • Interruptions          │  • Low-value tasks        │
          │  • Administrative work    │  • Parked ideas           │
          └───────────────────────────┴───────────────────────────┘
```

### Theoretical Foundation

- **The Mere Urgency Effect:** in five experiments, people tended to choose urgent tasks over important ones, even when the important ones had objectively higher payoffs.  
  *Reference:* Zhu, M., Yang, Y., & Hsee, C. K. (2018). The Mere Urgency Effect. *Journal of Consumer Research*, 45(3), 673–690. [https://doi.org/10.1093/jcr/ucy008](https://doi.org/10.1093/jcr/ucy008)
- **Eisenhower's 1954 address:** speaking to the World Council of Churches, Eisenhower quoted a former college president: *"I have two kinds of problems, the urgent and the important. The urgent are not important, and the important are never urgent."*  
  *Transcript:* [The American Presidency Project (UC Santa Barbara)](https://www.presidency.ucsb.edu/documents/address-the-second-assembly-the-world-council-churches-evanston-illinois)
- **Pre-attentive colour grouping:** each quadrant has its own border colour (rose, sky, amber, zinc), so the eye can separate the groups before reading them. Headings and icons say the same without colour.

---

## 4. Key Features & Keyboard Shortcuts

- **Accessible drag and drop:** move tasks by mouse, touch or keyboard with `@dnd-kit/react`. Arrow keys also reach empty quadrants, a live region announces each step, and a "Move to" menu needs no dragging.
- **Native dialogs:** `<dialog>` elements keep focus inside and return it to the control that opened them.
- **Undo:** deleting a task shows an Undo message for 10 seconds, which waits while you point at it or focus it.
- **Workspaces:** separate sets of tasks and collections, such as Work and Personal, that never mix.
- **Timezone-safe due dates:** stored as plain `YYYY-MM-DD` calendar days, so they do not shift between timezones.
- **JSON backups:** export one workspace or everything. Restoring replaces that workspace or everything, after Zod validation and a preview.
- **Markdown checklists:** import only adds tasks to the current workspace. See the [format](docs/markdown-format.md).
- **Filters and command palette:** filter by collection or due date. `Ctrl K` or `⌘ K` searches titles and tags, opens the chosen task directly, and runs commands.
- **Offline PWA:** installable, works without a connection after the first visit, and updates only when you agree.

### Keyboard Shortcuts

| Key | Action |
|:---|:---|
| `C` | New task |
| `1`–`4` | New task in Do First, Schedule, Delegate or Backlog |
| `Ctrl K` / `⌘ K` | Search and commands |
| `[` | Expand or collapse the sidebar |
| `?` | Show all shortcuts |
| `Ctrl Enter` / `⌘ Enter` | Save the task form |
| `Esc` | Close a dialog or menu, or cancel a move |

To move a task by keyboard, focus its handle and press `Space` or `Enter`, use the arrow keys, then press `Space` or `Enter` again to drop it.

---

## 5. Tech Stack

| Layer | Technology | Purpose |
|:---|:---|:---|
| **UI Framework** | [React 19](https://react.dev/) | Components and hooks |
| **Language** | [TypeScript 5.8](https://www.typescriptlang.org/) | Strict types, inferred from the Zod schemas |
| **Local Database** | [Dexie.js 4](https://dexie.org/) | IndexedDB with live queries, compound indexes and migrations |
| **Validation** | [Zod 4](https://zod.dev/) | Checks stored records, backups and imports. Runs in `jitless` mode, because the Content Security Policy blocks `eval`. |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) | Utility classes and a small set of theme tokens |
| **Drag & Drop** | [@dnd-kit/react](https://dndkit.com/) | Mouse, touch and keyboard dragging |
| **Command Menu** | [cmdk](https://cmdk.paco.me/) | Command palette |
| **Build & PWA** | [Vite 6](https://vite.dev/) + [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) | Dev server, production build and service worker |
| **Testing** | [Vitest 5](https://vitest.dev/) + [Playwright](https://playwright.dev/) | Unit tests, and browser tests in Chromium and WebKit |

---

## 6. Getting Started

**Prerequisite:** Node.js `v22.12.0` or higher, which Vitest 5 requires.

```bash
git clone https://github.com/naimr02/kanso.git
cd kanso
npm ci
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

| Command | Purpose |
|:---|:---|
| `npm run lint` | ESLint, including accessibility rules |
| `npm run typecheck` | TypeScript |
| `npm run build` | Typecheck and production build |
| `npm test` | Vitest, in three timezones |
| `npm run test:coverage` | The same with coverage: at least 90% of lines in `src/db`, `src/backup`, `src/shortcuts` and `src/lib` |
| `npm run test:e2e` | Playwright, against the production build |
| `npm run generate-icons` | Regenerate the icons from `public/kanso-logo.svg` |

Playwright needs its browsers once, and a build before each run:

```bash
npx playwright install chromium webkit
npm run build
npm run test:e2e
```

On Linux, WebKit may need system libraries: add `--with-deps` to the install command on Debian or Ubuntu, or run only Chromium with `npm run test:e2e -- --project=chromium`.

GitHub Actions runs lint, typecheck, unit tests with coverage, the build and the browser tests on every pull request and every push to `main`.

---

## 7. License

Distributed under the [MIT License](LICENSE).
