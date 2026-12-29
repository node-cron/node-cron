# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!-- Unreleased changes are staged in the open release-please PR, not here. -->

## [4.7.1](https://github.com/node-cron/node-cron/compare/v4.7.0...v4.7.1) (2026-12-29)


### Fixed

* allow a background task to restart from its task:failed listener ([#685](https://github.com/node-cron/node-cron/issues/685)) ([1c1a269](https://github.com/node-cron/node-cron/commit/1c1a269af18906d3004c5ee8751890bdc772ef42))
* catch synchronous coordinator onComplete errors in background tasks ([#679](https://github.com/node-cron/node-cron/issues/679)) ([c05ad20](https://github.com/node-cron/node-cron/commit/c05ad20ca0f64aa44d412b49ad9bf353c929cf49))
* reject day-of-month tokens that never occur in the given month ([#683](https://github.com/node-cron/node-cron/issues/683)) ([c367879](https://github.com/node-cron/node-cron/commit/c3678791e93c39dc38983ba2c4692eb81e0cae39))
* reject month and weekday names in cron steps and occurrences ([#678](https://github.com/node-cron/node-cron/issues/678)) ([9a7ecfd](https://github.com/node-cron/node-cron/commit/9a7ecfd98a4c5c87990f80bf178c986a4504e553))
* report background runs whose error or result cannot be serialized ([#677](https://github.com/node-cron/node-cron/issues/677)) ([1f8875c](https://github.com/node-cron/node-cron/commit/1f8875c73605c1dc6d7131712b2dbad89d5fcd8d)), refs [#676](https://github.com/node-cron/node-cron/issues/676)
* settle runs cancelled during maxRandomDelay so coordinators release them ([#673](https://github.com/node-cron/node-cron/issues/673)) ([8b881d2](https://github.com/node-cron/node-cron/commit/8b881d2b165c7e8318bbf66a5aec0a799a41cd53))
* skip stale distributed coordinator grants after stopping ([#687](https://github.com/node-cron/node-cron/issues/687)) ([d1ca2bb](https://github.com/node-cron/node-cron/commit/d1ca2bb0e334afe0a6a9c421d437d997f645b839))
* stop the daemon after overlapping background runs finish ([#681](https://github.com/node-cron/node-cron/issues/681)) ([9495566](https://github.com/node-cron/node-cron/commit/949556656bd6ba92b27c91273c959ccedda1b4f2))
* wait for running tasks in shutdown() with an infinite timeout ([#686](https://github.com/node-cron/node-cron/issues/686)) ([4c40b1a](https://github.com/node-cron/node-cron/commit/4c40b1af3bc65b6718de86aa92119cb3865f7226))


### Changed

* drop a redundant in-flight check before killing the daemon ([#712](https://github.com/node-cron/node-cron/issues/712)) ([68c2fbb](https://github.com/node-cron/node-cron/commit/68c2fbb82b9e8fd1e0865bce20d647eac3943fed))
* track jitter timers and their cancellers in a single map ([#713](https://github.com/node-cron/node-cron/issues/713)) ([ae6adf9](https://github.com/node-cron/node-cron/commit/ae6adf9c6643ddcd79410c8d3ab7097be059fc04))

## [4.7.0](https://github.com/node-cron/node-cron/compare/v4.6.2...v4.7.0) (2026-12-28)


### Added

* add isExecuting() to observe scheduled and manual runs ([#675](https://github.com/node-cron/node-cron/issues/675)) ([bd725e7](https://github.com/node-cron/node-cron/commit/bd725e777effe384d74afa3762439e402ba159a2)), refs [#611](https://github.com/node-cron/node-cron/issues/611)


### Fixed

* accept tab-separated cron expressions ([#671](https://github.com/node-cron/node-cron/issues/671)) ([4010421](https://github.com/node-cron/node-cron/commit/4010421d4339570e982590395a95f13da8bcfea7))
* match complete month and weekday names ([#644](https://github.com/node-cron/node-cron/issues/644)) ([93cad07](https://github.com/node-cron/node-cron/commit/93cad07ba0b7ed9a2eeb12fd77d1ce1bb54d202b))
* reject inverted ranges with an out-of-range endpoint ([#640](https://github.com/node-cron/node-cron/issues/640)) ([fdf8a62](https://github.com/node-cron/node-cron/commit/fdf8a62ac8d2019a7982907b02ce2e9cc0a5a02b))
* reject malformed tokens containing an asterisk ([#650](https://github.com/node-cron/node-cron/issues/650)) ([7ffd5a4](https://github.com/node-cron/node-cron/commit/7ffd5a478378848ce49f3a974bf1b65549007fd7))
* transition task state to idle before emitting execution:failed ([#669](https://github.com/node-cron/node-cron/issues/669)) ([b000268](https://github.com/node-cron/node-cron/commit/b000268f1624469dac1bad011f0b6ac0fbc65782))
* wait for manual and overlapping runs in shutdown() ([#668](https://github.com/node-cron/node-cron/issues/668)) ([86ce293](https://github.com/node-cron/node-cron/commit/86ce29318d1c0411d88ef411e7803284edd0d99f))

## [4.6.2](https://github.com/node-cron/node-cron/compare/v4.6.1...v4.6.2) (2026-12-24)


### Fixed

* cancel every run waiting on maxRandomDelay when a task stops ([#665](https://github.com/node-cron/node-cron/issues/665)) ([708ee67](https://github.com/node-cron/node-cron/commit/708ee671ae5153d088a422ff647b1d5696bf437e)), refs [#656](https://github.com/node-cron/node-cron/issues/656)
* choose the first occurrence of repeated local times ([#638](https://github.com/node-cron/node-cron/issues/638)) ([e4b58ab](https://github.com/node-cron/node-cron/commit/e4b58ab7dc10ebff02a84d7c65f868b2286c46ec))
* clear shutdown deadlines and listeners ([#646](https://github.com/node-cron/node-cron/issues/646)) ([4d649a5](https://github.com/node-cron/node-cron/commit/4d649a5596c20d265dd372c5e78ed7c7f86090d5))
* keep a background task running when it is restarted during a run ([#653](https://github.com/node-cron/node-cron/issues/653)) ([ea03c82](https://github.com/node-cron/node-cron/commit/ea03c823764b029314c76129d07f60c41672cd07))
* keep the first scheduled time after a partial-hour DST gap ([#652](https://github.com/node-cron/node-cron/issues/652)) ([319adae](https://github.com/node-cron/node-cron/commit/319adae8a01b7b94e922ba54d610c63404789359))
* keep the message of AggregateError failures from background tasks ([#648](https://github.com/node-cron/node-cron/issues/648)) ([de5ea2c](https://github.com/node-cron/node-cron/commit/de5ea2c19a219c1f5c8aafb55edc6e945d0716bf))
* keep the run in progress when a background task is restarted ([#667](https://github.com/node-cron/node-cron/issues/667)) ([0731e00](https://github.com/node-cron/node-cron/commit/0731e0068cc2868932a76f28f5268b2207f1d5d3))
* preserve falsy inline errors in lastRun ([#647](https://github.com/node-cron/node-cron/issues/647)) ([c1d1697](https://github.com/node-cron/node-cron/commit/c1d16971342eec9b38385d3da30eb9aa14608ada))
* reject pending execute() calls when the background daemon exits unexpectedly ([#654](https://github.com/node-cron/node-cron/issues/654)) ([206c655](https://github.com/node-cron/node-cron/commit/206c655d1f59c3329915332e8ed6bad7efa0d468))
* resolve background task paths from encoded ESM URLs ([#641](https://github.com/node-cron/node-cron/issues/641)) ([b835ef4](https://github.com/node-cron/node-cron/commit/b835ef4cbc25f516d00006b5a490c6e63fc0dba9))
* return null from getNextRun and msToNext for destroyed tasks ([#639](https://github.com/node-cron/node-cron/issues/639)) ([f7002a9](https://github.com/node-cron/node-cron/commit/f7002a902675c20447a690bb353aec9d6bcceba6))
* stop the background daemon when a run is waiting on maxRandomDelay ([#666](https://github.com/node-cron/node-cron/issues/666)) ([f5fca45](https://github.com/node-cron/node-cron/commit/f5fca45c6a5644b2707e43a4a0d751101b3d7662))
* wait for destroy acknowledgement before killing the daemon ([#642](https://github.com/node-cron/node-cron/issues/642)) ([f558096](https://github.com/node-cron/node-cron/commit/f558096dc456e0a96815254b0b825463058111ed))

## [4.6.1](https://github.com/node-cron/node-cron/compare/v4.6.0...v4.6.1) (2026-12-24)


### Fixed

* compute nowWithoutMs() from the epoch so a DST process time zone cannot move "now" back an hour ([#626](https://github.com/node-cron/node-cron/issues/626)) ([80fd20a](https://github.com/node-cron/node-cron/commit/80fd20a3e921549ad2165043b9b137c885f4fde5)), closes [#624](https://github.com/node-cron/node-cron/issues/624)
* honor maxExecutions for failing scheduled tasks ([#622](https://github.com/node-cron/node-cron/issues/622)) ([011bfbb](https://github.com/node-cron/node-cron/commit/011bfbba5883afef5f7caa2b7235ef02bb646a95))
* preserve once listeners in inline tasks ([#620](https://github.com/node-cron/node-cron/issues/620)) ([252e5cd](https://github.com/node-cron/node-cron/commit/252e5cd7ee1b22dc11f7fb3c00ad29a21804d245))
* settle task.execute() when the error hook throws ([#621](https://github.com/node-cron/node-cron/issues/621)) ([da425dd](https://github.com/node-cron/node-cron/commit/da425dd8a314c82ebf32d77f3d64a1a9b97a50ad))

## [4.6.0](https://github.com/node-cron/node-cron/compare/v4.5.0...v4.6.0) (2026-07-04)


### Added

* add cron.shutdown(timeout?) for graceful process teardown ([#589](https://github.com/node-cron/node-cron/issues/589)) ([35f1a61](https://github.com/node-cron/node-cron/commit/35f1a61ba7cef987f7ed342489d8d0f0220553b8))
* add unref option for heartbeat timers ([#588](https://github.com/node-cron/node-cron/issues/588)) ([35cb140](https://github.com/node-cron/node-cron/commit/35cb140d9c2d790ff295d54fbe82f6eec9b27e33))
* **day-of-month:** Quartz-style W, L-n and ? modifiers ([#570](https://github.com/node-cron/node-cron/issues/570)) ([cbe379b](https://github.com/node-cron/node-cron/commit/cbe379bce9d770c84328399dca514bd92a467c18))
* emit task:failed when a background daemon exits unexpectedly ([7bd91d6](https://github.com/node-cron/node-cron/commit/7bd91d62d1472d52f9adbddfddc0c47458623080))
* support cron expression nicknames ([@yearly](https://github.com/yearly), [@daily](https://github.com/daily), etc.) ([#579](https://github.com/node-cron/node-cron/issues/579)) ([6a6e14e](https://github.com/node-cron/node-cron/commit/6a6e14e43ab4ce5c21b52414a17e3e20311bd7bf))


### Fixed

* background task state transition on stop/destroy without fork ([#584](https://github.com/node-cron/node-cron/issues/584)) ([9dbc6de](https://github.com/node-cron/node-cron/commit/9dbc6de269cf5855b0afc037fb4446ef9791d761))
* clear jitter timeout on runner stop ([#583](https://github.com/node-cron/node-cron/issues/583)) ([28b8146](https://github.com/node-cron/node-cron/commit/28b8146dd164ea992e1d5a649756b2bba4e062c4))
* CommonJS type resolution ([#608](https://github.com/node-cron/node-cron/issues/608)) ([ee9d294](https://github.com/node-cron/node-cron/commit/ee9d294e71e526edffa2a2f902cad71e1f570d44))
* correct falied-&gt;failed typo in daemon task error log ([#594](https://github.com/node-cron/node-cron/issues/594)) ([66c6961](https://github.com/node-cron/node-cron/commit/66c6961f2140d84cb71b101013abc170977297eb))
* correct shutdown listener typing that broke the build ([#595](https://github.com/node-cron/node-cron/issues/595)) ([7aac3ad](https://github.com/node-cron/node-cron/commit/7aac3adc22516faad054f2b3ef7362edf62e20f3))
* correlate execute() by id, isolate event hooks, and stop counting manual runs toward maxExecutions ([#607](https://github.com/node-cron/node-cron/issues/607)) ([0f039a9](https://github.com/node-cron/node-cron/commit/0f039a94dcaf6221ea406221b1e7c5eb34a47c4b))
* daemon serialized task state with wrong field name ([#587](https://github.com/node-cron/node-cron/issues/587)) ([688d465](https://github.com/node-cron/node-cron/commit/688d465b82889f07f39dfef9170d808c1f40330e))
* expand inverted ranges with wrap-around instead of silently swapping ([#602](https://github.com/node-cron/node-cron/issues/602)) ([a10ae53](https://github.com/node-cron/node-cron/commit/a10ae53626f1cc6e426e23266423f5e334a6871e))
* harden cron.shutdown() teardown ([#598](https://github.com/node-cron/node-cron/issues/598)) ([a0b0d1f](https://github.com/node-cron/node-cron/commit/a0b0d1ff9313d0f8532130e5fcb873f29f48fd1f))
* kill orphan child process on background task stop/destroy timeout ([#582](https://github.com/node-cron/node-cron/issues/582)) ([8179e10](https://github.com/node-cron/node-cron/commit/8179e105a02b91035bce441309c1cda12aaf4c4a))
* make concurrent background start() await the daemon and time out coordinator lookups ([#605](https://github.com/node-cron/node-cron/issues/605)) ([446f03a](https://github.com/node-cron/node-cron/commit/446f03ae8f366683c43b186b93bcba5091a00042))
* make lifecycle calls on a destroyed task safe no-ops ([#600](https://github.com/node-cron/node-cron/issues/600)) ([7fa9795](https://github.com/node-cron/node-cron/commit/7fa979514f9181aa63b0363cddb2acbf045b1f8c))
* prevent double destroy on registry remove ([#585](https://github.com/node-cron/node-cron/issues/585)) ([8ae9f06](https://github.com/node-cron/node-cron/commit/8ae9f06463954754d4958f9eb478aed73e8adc4d))
* **release-please:** match existing v-prefixed tags ([#575](https://github.com/node-cron/node-cron/issues/575)) ([e43c152](https://github.com/node-cron/node-cron/commit/e43c152188d993f59a12e3e9e258a695b44ca579))
* runner promise bugs that could hang scheduling or crash process ([#581](https://github.com/node-cron/node-cron/issues/581)) ([0ae62be](https://github.com/node-cron/node-cron/commit/0ae62be8b3639762f1b09569cbb66503c940d8e5))
* unref the IPC channel so background tasks let the process exit ([#599](https://github.com/node-cron/node-cron/issues/599)) ([534e593](https://github.com/node-cron/node-cron/commit/534e59344c019bc69869bc33e5cdcf1ff8ae1f1e))
* validate the cron expression when scheduling a task ([#603](https://github.com/node-cron/node-cron/issues/603)) ([196e6cd](https://github.com/node-cron/node-cron/commit/196e6cd41ac32ab9df56668ac70e1b5232384bb8))
* validate() consistency and multi-asterisk expansion ([#606](https://github.com/node-cron/node-cron/issues/606)) ([8cf41c4](https://github.com/node-cron/node-cron/commit/8cf41c436f5b544e32908d6e73b2679e973074e3))
* weekday 7-to-0 conversion corrupting ranges ([#580](https://github.com/node-cron/node-cron/issues/580)) ([c8a3943](https://github.com/node-cron/node-cron/commit/c8a3943817cc1338d4f03dbc7ad52fa34d449134))


### Changed

* replace chai and sinon with native vitest assertions ([#590](https://github.com/node-cron/node-cron/issues/590)) ([d29d07a](https://github.com/node-cron/node-cron/commit/d29d07a005911b4ae19ce5a6bb55571018972e1f))

## [4.5.0] - 2026-06-21

### Added
- **`lastRun()`** introspection getter on `ScheduledTask`: returns `{ date, result }` after
  a successful execution, `{ date, error }` after a failed one, or `null` before the first
  run. ([#557])
- **Extended day-of-week tokens**: `<weekday>#<nth>` (nth weekday of the month, e.g.
  `1#1` for the first Monday) and `<weekday>L` (last weekday of the month, e.g. `5L`
  for the last Friday). ([#560])

### Performance
- Cache `Intl.DateTimeFormat` instances per timezone instead of rebuilding on every
  call. ([#561])
- Parse the cron expression once per `TimeMatcher` instead of re-parsing in
  `MatcherWalker`. ([#562])
- Compute the GMT offset lazily (only when formatting ISO strings, not during the
  next-run search). ([#563])
- Replace `crypto.randomBytes` with `crypto.randomUUID` for internal ID
  generation. ([#564])
- Skip `setTimeout` jitter wrapper when `maxRandomDelay` is zero. ([#565])
- Bundle dist into flat files instead of preserving the module tree (reduces import
  time). ([#566])

### Fixed
- Flaky `should schedule a task` test: poll for the first execution instead of
  asserting an exact count after a fixed sleep.

### Changed
- Renamed internal functions `interprete` to `interpret` and
  `appendSeccondExpression` to `appendSecondExpression`. ([#567])
- Rewritten README and package metadata to surface scheduling capabilities
  (overlap prevention, distributed coordination, background tasks). ([#568])

## [4.4.1] - 2026-06-18

### Changed
- Renamed the `distributedTtl` option to **`distributedLease`** (same meaning:
  the safety lease, in ms, for lease-based coordinators). The old name was the
  only abbreviation in the options API; the new one groups with `distributed`.
  `distributedTtl` was introduced in 4.4.0 and is removed without an alias.

## [4.4.0] - 2026-06-17

### Added
- **Task introspection** on `ScheduledTask`: `getNextRuns(n)` (preview the next N
  run times), `match(date)`, `msToNext()`, `isBusy()`, `runsLeft()` and
  `getPattern()`. ([#547])
- **`cron.parse(expression)`** and **`cron.validateDetailed(expression)`**:
  decompose an expression into its fields, or get every field-level problem
  (without throwing) for tooling and richer error messages. ([#548])
- **Distributed run coordination** — opt-in `distributed: true` runs a task on a
  single instance per fire across a fleet. Ships a built-in `NODE_CRON_RUN`
  env-var default (one designated runner, no dependencies) and a pluggable
  `RunCoordinator` (via `setRunCoordinator`, or the per-task `runCoordinator`
  option) for high-availability, per-fire coordination (e.g. a Redis lock).
  Adds the `distributedTtl` option and an `execution:skipped` event carrying a
  `reason` (`'not-elected'` | `'coordinator-error'`). Works for inline and
  background tasks. ([#549])

### Fixed
- `getNextMatch` no longer scans every time of day on a day that matches the
  day-of-month but not the weekday. A dense expression constrained by both
  (e.g. `* * * 15 * 1`) could take minutes to resolve; it is now instant.

### Changed
- Internal-only cleanups (no public API change): fixed the `milisecond` →
  `millisecond` spelling and the `convertion/` → `conversion/` directory name.

## [4.3.0] - 2026-06-17

### Added
- **`L` (last day of month)** in the day-of-month field — e.g. `0 0 12 L * *`,
  leap-year aware and combinable with explicit days (`15,L`). ([#147])
- **`missedExecutionTolerance`** option (ms, default `1000`): a heartbeat that
  wakes a little late still runs its slot instead of being reported as missed.
  Always capped to the gap to the next slot, so it can never run a slot twice.
  ([#485])
- **`startTimeout`** option for background tasks (ms, default `5000`). ([#535])

### Fixed
- DST correctness in `getNextMatch`: no more ~1-year overshoot when a daily time
  falls in the spring-forward gap. ([#518])
- Background task start failures now reject with the **real cause** (e.g.
  unsupported TypeScript syntax, missing file) instead of an opaque timeout, and
  a failed or timed-out start no longer leaves an **orphaned daemon** running.
  ([#484])
- Long-timer drift no longer produces spurious "missed execution" warnings or
  skipped runs on daily/weekly schedules. ([#485])

### Changed
- Minimum supported Node.js is now **>= 20** (was `>= 20.11`); tested on Node
  20, 22 and 24.

> **Behavior note:** `missedExecutionTolerance` defaults to `1000`ms, so a
> scheduled run that wakes up to ~1s late now **executes** instead of emitting
> `execution:missed`. This is a bug-fix improvement, not an API break.

## [4.2.1] - 2025-07-10

### Fixed
- ESM/CJS interop and task-file import on Windows.

## [4.2.0] - 2025-06-30

### Added
- `getTasks()` and `getTask(id)` to inspect the task registry.

## [4.1.1] - 2025-06-20

### Fixed
- Overlap prevention (`noOverlap`).

## [4.1.0] - 2025-05-30

### Added
- Jitter via the `maxRandomDelay` option.

### Fixed
- `createID` compatibility with older Node versions (e.g. Node 16).

## [4.0.7] - 2025-05-22

### Fixed
- Dropped `timeZoneName` from the localized-time conversion (DST handling).

## [4.0.6] - 2025-05-20

### Fixed
- `getNextMatch` edge cases, including a time parsed as `24:00`.

## [4.0.5] - 2025-05-13

### Added
- Missing task options.

## [4.0.4] - 2025-05-12

### Fixed
- GMT offset on Node 16 and the `crypto` import.

## [4.0.3] - 2025-05-11

### Fixed
- Background task file resolution path.

## [4.0.2] - 2025-05-11

### Fixed
- Cap the heartbeat delay so long intervals don't overflow `setTimeout`.

## [4.0.1] - 2025-05-11

### Fixed
- Dual CommonJS/ESM build output.

## [4.0.0] - 2025-05-10

Full rewrite in TypeScript with a new, event-driven API: lifecycle events,
background tasks (run a task file in a forked process), `createTask` for tasks
that start stopped, per-task `logger`, and a dual ESM/CJS build. The legacy
`scheduled`/`runOnInit` options were removed and several event names changed.
See the [migration guide](https://nodecron.com/migrating-from-v3).

[4.5.0]: https://github.com/node-cron/node-cron/compare/v4.4.1...v4.5.0
[4.4.1]: https://github.com/node-cron/node-cron/compare/v4.4.0...v4.4.1
[4.4.0]: https://github.com/node-cron/node-cron/compare/v4.3.0...v4.4.0
[4.3.0]: https://github.com/node-cron/node-cron/compare/v4.2.1...v4.3.0
[4.2.1]: https://github.com/node-cron/node-cron/compare/v4.2.0...v4.2.1
[4.2.0]: https://github.com/node-cron/node-cron/compare/v4.1.1...v4.2.0
[4.1.1]: https://github.com/node-cron/node-cron/compare/v4.1.0...v4.1.1
[4.1.0]: https://github.com/node-cron/node-cron/compare/v4.0.7...v4.1.0
[4.0.7]: https://github.com/node-cron/node-cron/compare/v4.0.6...v4.0.7
[4.0.6]: https://github.com/node-cron/node-cron/compare/v4.0.5...v4.0.6
[4.0.5]: https://github.com/node-cron/node-cron/compare/v4.0.4...v4.0.5
[4.0.4]: https://github.com/node-cron/node-cron/compare/v4.0.3...v4.0.4
[4.0.3]: https://github.com/node-cron/node-cron/compare/v4.0.2...v4.0.3
[4.0.2]: https://github.com/node-cron/node-cron/compare/v4.0.1...v4.0.2
[4.0.1]: https://github.com/node-cron/node-cron/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/node-cron/node-cron/releases/tag/v4.0.0
[#147]: https://github.com/node-cron/node-cron/issues/147
[#484]: https://github.com/node-cron/node-cron/issues/484
[#485]: https://github.com/node-cron/node-cron/issues/485
[#518]: https://github.com/node-cron/node-cron/issues/518
[#535]: https://github.com/node-cron/node-cron/pull/535
[#557]: https://github.com/node-cron/node-cron/pull/557
[#560]: https://github.com/node-cron/node-cron/pull/560
[#561]: https://github.com/node-cron/node-cron/pull/561
[#562]: https://github.com/node-cron/node-cron/pull/562
[#563]: https://github.com/node-cron/node-cron/pull/563
[#564]: https://github.com/node-cron/node-cron/pull/564
[#565]: https://github.com/node-cron/node-cron/pull/565
[#566]: https://github.com/node-cron/node-cron/pull/566
[#567]: https://github.com/node-cron/node-cron/pull/567
[#568]: https://github.com/node-cron/node-cron/pull/568
[#547]: https://github.com/node-cron/node-cron/pull/547
[#548]: https://github.com/node-cron/node-cron/pull/548
[#549]: https://github.com/node-cron/node-cron/pull/549
