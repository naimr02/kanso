# Kanso (簡素)

[![CI](https://github.com/naimr02/kanso/actions/workflows/ci.yml/badge.svg)](https://github.com/naimr02/kanso/actions/workflows/ci.yml)

A local-first Eisenhower matrix that runs in the browser. Tasks go into four quadrants by urgency and importance, and everything stays in IndexedDB on your device: no account, no server, no tracking.

[Live app](https://kanso-bice.vercel.app) · [Markdown format](docs/markdown-format.md) · [License](LICENSE)

<img src="docs/screenshot.png" width="100%" alt="Kanso with sample tasks in the Do First, Schedule, Delegate and Backlog quadrants, and a sidebar listing collections.">

## 01 / Features

- **Matrix**: Do First, Schedule, Delegate and Backlog. Tasks have notes, a due date, tags and a collection. Deleting one can be undone.
- **Workspaces**: separate sets of tasks and collections, such as Work and Personal.
- **Filters**: by collection and due date. Completed tasks stay in place, move to the bottom or are hidden.
- **Drag and drop**: by mouse, touch or keyboard, with a "Move to" menu that needs no dragging.
- **Command palette**: search tasks by title or tag, create, filter and export.
- **Import and export**: JSON backups and Markdown checklists, with a preview before anything changes.
- **Offline**: an installable PWA that works without a connection after the first visit.

## 02 / Keyboard

| Key | Action |
|---|---|
| `C` | New task |
| `1` to `4` | New task in Do First, Schedule, Delegate or Backlog |
| `Ctrl K` or `⌘ K` | Search and commands |
| `[` | Expand or collapse the sidebar |
| `?` | Show all shortcuts |
| `Ctrl Enter` or `⌘ Enter` | Save the task form |
| `Esc` | Close a dialog or menu, or cancel a move |

To move a task, focus its handle and press `Space` or `Enter`, use the arrow keys, then press `Space` or `Enter` again to drop it.

Single keys do nothing while you type, while a dialog is open or while a task is dragged.

## 03 / Architecture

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
|---|---|
| `src/db` | Schemas, migrations and repositories, which make every write |
| `src/backup` | JSON and Markdown export, import and preview |
| `src/shortcuts` | Shortcut registry and dispatcher |
| `src/components`, `src/hooks` | Interface and live queries |
| `src/lib`, `src/state` | Dates, reordering, and which dialog is open |
| `e2e` | Playwright tests |

- **Data**: components never write to the database directly. Repositories validate each record and write in transactions. Older databases are migrated when the app opens.
- **Order**: `moveTask` is the only way to reorder. It renumbers the whole quadrant, including tasks that a filter hides.
- **Dates**: a due date is a plain `YYYY-MM-DD` calendar day, so it does not shift between timezones.
- **Shortcuts**: the dispatcher, the help list and the hints in the interface read one registry.

### Backups

| Format | Export | Import |
|---|---|---|
| JSON | One workspace or everything | Replaces that workspace or everything. Files from older versions still work. |
| Markdown | One workspace or everything | Only adds tasks to the current workspace. See the [format](docs/markdown-format.md). |

A file is checked completely before the preview appears. If anything in it is invalid, nothing is imported.

### Accessibility

- Dragging uses `@dnd-kit/react` with custom keyboard moves, which also reach empty quadrants. A live region announces each step, for example "Moved 'Draft script' to Schedule, position 2 of 4."
- Dialogs are native `<dialog>` elements: focus stays inside and returns to the control that opened them.
- Playwright runs axe on the matrix, menus and dialogs, and checks that focused controls have a visible outline. Reduced motion is respected.

### Offline and updates

- The service worker stores the whole app, including its font and icons. Nothing is loaded from another server.
- A new version waits until you accept "Update available", so an open form is never lost.
- To install Kanso, use the browser's install option, or "Add to Home Screen" on iOS.

### Trade-offs

- There is no sync. Each browser has its own data, and a JSON backup is the way to move it.
- Clearing site data deletes your tasks. Settings can ask the browser not to remove them when the disk is nearly full, but only a backup protects you fully.
- `@dnd-kit/react` has not reached 1.0, so its version is pinned and the ordering logic does not depend on it.

## 04 / Development

Requires Node 22.12 or later.

```bash
git clone https://github.com/naimr02/kanso.git
cd kanso
npm ci
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint, including accessibility rules |
| `npm run typecheck` | TypeScript |
| `npm run build` | Typecheck and production build |
| `npm test` | Vitest, in three timezones |
| `npm run test:coverage` | The same with coverage: at least 90% of lines in `db`, `backup`, `shortcuts` and `lib` |
| `npm run test:e2e` | Playwright against the production build |
| `npm run generate-icons` | Regenerate the icons from `public/kanso-logo.svg` |

The browser tests need a build and, once, the browsers:

```bash
npx playwright install chromium webkit
npm run build
npm run test:e2e
```

On Linux, WebKit may need system libraries: add `--with-deps` on Debian or Ubuntu, or run only Chromium with `npm run test:e2e -- --project=chromium`. The offline and touch tests run only in Chromium, where Playwright supports them.

GitHub Actions runs lint, typecheck and unit tests with coverage, plus the build and browser tests in Chromium and WebKit, on every pull request and every push to `main`.

## 05 / License

[MIT](LICENSE)
