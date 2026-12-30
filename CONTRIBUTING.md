# Contributing

Set up the project with the [Quick start](README.md#quick-start). For anything bigger than a small fix, open an issue first so we can agree on the approach.

## Where things are

| Folder | What's in it |
|---|---|
| `server.ts`, `libs/` | API (Express, MongoDB) |
| `ui/` | Hub and landing page (Next.js) |
| `companion/ui/` | The panel shown on the page (React) |
| `companion/extensions/` | Browser extension that loads the panel |
| `plugin/` | MCP server and agent skills |
| `seeds/` | Demo notes that `make seed` adds |

## Run it while developing

`make dev` (Windows: `npm run dev`) starts MongoDB, the API and the Hub, and the Hub reloads as you edit. If you used `make start`, run `make stop` first, since both use the same ports.

## Pull requests

- Branch from `develop` and open the PR against it ([GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow)).
- Make the smallest change that does the job, one topic per PR.
- Keep the description to a few bullets on what changed. Add `Closes #12` if it fixes an issue.
- The Tests and Security Audit checks must pass.

## Tests

```bash
npm test                      # API
npm --prefix ui test          # Hub
npm --prefix companion test   # panel and extension
```

- Cover all edge cases, but only the most critical happy flows.
- Arrange, act, assert, with one act per test ([Microsoft's unit testing best practices](https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices)).
- Group tests by method with `describe`. Start names with `it` and say exactly what the test asserts: "it refuses a request for another site's notes", not "says so".
- Put the input in a named variable before the act.
- No magic strings. Constant names say what they hold (`REFUSED_RESPONSE`, `NO_NOTES_TEXT`), and related ones stay together (all `OWN_*`, then all `OTHER_*`).
- Use the simplest valid value, such as `"2".repeat(24)` for a Mongo id.
- Split a long test file by method.
- Panel tests go in `companion/ui/tests`, in the same folders as `src`.

## Storybook

Add or update the `*.stories.tsx` next to a visual component when you change it: one `Default` story, and at most two more.

```bash
npm --prefix ui run storybook             # Hub
npm --prefix companion/ui run storybook   # panel
```

## Demo notes

If you change something the demos in `seeds/` point at (this repo's GitHub page or the Hub), update them in the same PR:

1. Delete the **document.io demo** project in the Hub and run `make seed`.
2. Open both demos and check that every note shows on its element.
3. Fix the text or `target` in `seeds/*.json`, then repeat.

## Code conventions

These apply to people and coding agents alike. Agents: read them before changing code.

- [.claude/CLAUDE.md](.claude/CLAUDE.md): workflow, comments, tests and stories
- [ui/CLAUDE.md](ui/CLAUDE.md): colors in the Hub
- [review-pr](.claude/skills/review-pr/SKILL.md): the checklist PRs are reviewed against
- [How a note finds its element](docs/anchoring.md): read it before changing anchoring
