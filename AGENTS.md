# AGENTS.md

Guidelines and principles that any AI agent (Claude Code, Codex, Gemini, Cursor,
etc.) must respect when working in this repository. They complement
[CONTRIBUTING.md](./CONTRIBUTING.md), which applies to everyone.

If documentation is missing or contradicts the code, stop and ask your user
instead of implementing from assumption.

## Before opening a pull request

- Do not open a pull request unless there is an issue for it. Typo and
  documentation fixes are the only exception.
- If you find a possible bug, help your user open an issue with a reproduction
  through the public API, and stop there.
- Do not scan this repository for defects to turn into pull requests.
- Your user must understand the change and be able to answer review questions.

## How to work

- **Small steps, in scope.** Approval covers only what was described. No
  drive-by changes. Suggest other improvements separately, never fold them in.
- **Irreversible actions need explicit approval.** Push, merge, opening a pull
  request or an issue, commenting, publishing, deleting and rewriting history
  happen only when your user asks for that specific action.
- **Read before writing.** Read this file, the related issue and the source of
  the modules you are touching. Never implement from partial memory.
- **Done is more than "it runs".** It follows the conventions below, has tests,
  passes `npm run lint`, `npm run typecheck` and `npm test`, and updates the
  docs. State any unmet requirement as an explicit gap.
- **Report what's broken.** Mention failing tests, type errors or suspicious
  code, whether or not you caused them.
- **Follow-ups don't get buried.** No `// TODO` in code and no "future note" in
  a doc. Tell your user, who decides whether it becomes an issue.
- **Disclose AI use.** Every pull request and issue you help write must say which
  AI tool and model were used (for example, "Codex with GPT-5" or "Claude Code
  with Claude Sonnet"). Do the same in comments you draft.
- **No committed prompts** or other AI session output.

## Features are designed first

A non-trivial feature needs an agreed design in its issue before any code.
Discuss, in this order: the developer experience (how it feels to call it), the
public interfaces, then the behavior and edge cases, then the internals.

## Documentation

The site (nodecron.com) lives in `docs/`, with its own `package.json`.

- A change to the public API, behavior, defaults or errors updates the affected
  pages in the same pull request.
- Functions go in `docs/src/api-reference.md`, `ScheduledTask` methods in
  `task-lifecycle.md`, events in `event-listening.md` and task options in
  `scheduling-options.md`. `src/docs.test.ts` enforces this.
- Search `docs/` and `README.md` for the old behavior before calling it done.
  The test cannot catch a page that became wrong.
- If no page needs to change, say so in the pull request.
- Check the site builds: `cd docs && npm ci && npm run build`.

## Code conventions

- **TypeScript, ESM-first, zero runtime dependencies.** Zero dependencies is
  part of the project's identity. Dev dependencies are fine.
- **JSDoc on every exported entity** (classes, interfaces, methods, types).
- **ESLint** via `npm run lint`. Imports inside `src/` are relative.
- **Logging:** use node-cron's `Logger` (`src/logger.ts`), never `console.*` in
  library code. `ERROR` is an unexpected bug or broken state, `WARN` is an
  expected, handled condition (missed execution, overlap, validation failure).
  Background tasks cannot carry a custom logger across the process boundary;
  use `setLogger` for those.
- **Naming:** PascalCase for classes and types, camelCase for functions and
  fields, `UPPER_SNAKE_CASE` for constants.
- Small, single-purpose functions, intention-revealing names and early returns.
- Comments explain **why**, not what (JSDoc on the public API is the exception).
- No dead code, speculative abstractions, or "just in case" flags and shims.
- **Keep the public API small.** Every feature should have a one-line API. If it
  needs a paragraph to explain, it probably needs redesigning.

## Tests

- **Mandatory for new behavior.** A bug fix comes with a test that fails before
  the fix.
- **Vitest, colocated:** `foo.ts` and `foo.test.ts` in the same folder. The
  suite covers all lines; keep it that way.
- **Time and timezone changes** also run the dedicated suites
  (`src/time/dst.test.ts`, `src/time/dst-fuzz.test.ts`). Timing-sensitive tests
  must not depend on the system timezone.
- **Atomic commits:** one self-contained change each, never with failing tests,
  lint errors or a half-applied fix.

## Architecture

node-cron is a zero-dependency cron scheduler written in TypeScript (ESM and
CJS). It separates *what fires* (the Runner heartbeat) from *what a task is*
(`ScheduledTask`).

| Area | Files | Responsibility |
| --- | --- | --- |
| Facade | `node-cron.ts` | public API |
| Registry | `task-registry.ts` | registry of tasks by id |
| Scheduler | `scheduler/` | heartbeat, missed executions, overlap, jitter |
| Time | `time/` | date matching, next match, timezones and DST over `Intl` |
| Tasks | `tasks/` | inline tasks, background (child process) tasks, state machine |
| Pattern | `pattern/` | expression conversion and validation |
| Coordination | `coordinator/` | `RunCoordinator` interface, default, IPC bridge |

**Provider pattern.** The core does the minimum in memory; anything heavier is
injectable: an interface, a built-in default, and the option to bring your own.
`Logger` and `RunCoordinator` work this way. New extensibility follows the same
shape, never a hard dependency.

## Commands and Git

Package manager is npm, Node `>=20`.

- `npm run build` (watch: `npm run dev`)
- `npm test` (single file: `npx vitest run path/to/file.test.ts`)
- `npm run lint`, `npm run typecheck`, `npm run check` (lint and test)
- **Conventional Commits** for commits and pull request titles. Releases are
  automated by release-please from `main`.
- Pull requests target `main`. Don't force-push after review starts.
