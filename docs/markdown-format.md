# Markdown format

Kanso exports a workspace as a Markdown checklist and imports the same format. It is plain enough to write by hand.

```markdown
# Work

## Do First

- [ ] Finalize the roadmap
  - Collection: Strategy
  - Due: 2026-12-24
  - Tags: Planning, Q3\, Q4
  > Check the dates with design first.
  >
  > Then send it out.

- [x] Book the meeting room

## Backlog

- [ ] Sort old notes
```

## Rules

| Line | Meaning |
|---|---|
| `# Name` | A workspace. Exports write one per workspace; import only counts them. |
| `## Quadrant` | `Do First`, `Schedule`, `Delegate` or `Backlog`, in any case. Every task needs one above it. |
| `- [ ] Title` | An open task. `- [x]` is a completed one. Required, up to 255 characters. |
| `  - Collection: Name` | Up to 50 characters. Created if the workspace does not have it. |
| `  - Due: YYYY-MM-DD` | A real calendar date. No other date format is accepted. |
| `  - Tags: one, two` | Up to 10 tags of 30 characters. Write `\,` for a comma inside a tag and `\\` for a backslash. |
| `  > Text` | Notes, one quoted line per line of text, up to 5000 characters in total. |

- Collection, due date, tags and notes are optional, indented, and belong to the task above them. Each property may appear once per task.
- `*` and `+` work as bullets too, and quadrants may use any heading level from `##` down.
- Blank lines and one-line HTML comments are ignored.
- Any other line is an error. Import then lists the lines that are wrong and adds nothing, so no text is dropped silently.
- Files can be up to 10 MB.

## Importing

Import only adds tasks to the current workspace. It never changes or removes the ones already there, so importing a file twice adds its tasks twice. A file with several workspaces puts all of its tasks into the current one.

The format does not carry workspace settings, collection colours or timestamps, and a line break inside a title, tag or name becomes a space. For an exact copy, use a JSON backup.

Markdown exported by Kanso before version 1.0 cannot be imported.
