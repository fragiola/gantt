# Fragiola Gantt

A **headless**, accessible Gantt chart: a task tree with summary tasks and milestones, dependency
links of the four types, a multi-row time scale, a task list that is an APG treegrid, moving,
resizing, linking and reordering tasks by pointer and by keyboard, working time, auto-scheduling,
the critical path and baselines, and virtualised rows and time. It ships behaviour, accessibility
and composable primitives. It ships **no CSS, no icons, no menus, no editors and no text**: styling
belongs 100% to the consuming developer.

Its behaviour reference is SVAR React Gantt (`../references/react-gantt`, [Provenance](#provenance)),
studied and never copied. Its architecture is Fragiola's (`../guidelines`): a framework-free core, a
typed model of commands, an engine per chart on screen, a feature registry from the first feature,
and thin adapters that only render and wire.

| package | name | contains | depends on |
|---|---|---|---|
| `packages/core` | `@fragiola/gantt` | the document and its JSON Schemas, the date engine and the time scale, the model and its commands, the roll-up, the layout and the virtual window, the attribute records, the feature registry, the engine (viewport, keyboard, gestures), and one subpath entry per feature | DOM only through an owner document, **zero runtime deps** |
| `packages/react` | `@fragiola/gantt-react` | the `Gantt.*` primitives and their part hooks, the gantt ref, one entry per feature with its parts, and the whole core re-exported | the core, `react` and `react-dom` `^19` as peers |
| `packages/vue` | `@fragiola/gantt-vue` | the `Gantt.*` components and their part composables, `typedGantt`, the gantt ref, one entry per feature with its parts, and the whole core re-exported | the core, `vue` `^3.5` as a peer |
| `packages/angular` | `@fragiola/gantt-angular` | the Gantt directives (standalone, zoneless, `GANTT`), their injection functions, the gantt ref, one secondary entry per feature with its directives, an `internal` entry they share, and the whole core re-exported | the core, `@angular/core` `^22` as a peer |
| `apps/playground` | private | the dev shell (the examples in place, scenarios, the Inspector) and the unstyled fixtures (bare, interaction, stress) its Playwright suite drives | |
| `examples/shared`, `examples/react`, `examples/vue`, `examples/angular` | private | the examples' metadata, the five themes, the embed protocol, the manifest and every Playwright spec; the React embed app with the 23 examples and the vendored Fragiola UI; the Vue embed app with the same 23 examples and its kit over Reka UI; the zoneless Angular embed app with the same 23 examples and its kit of standalone directives | |
| `site` | private | the site export (contract v1.9): `project.json`, `examples.json`, `export.ts`, `contract.ts`, `dev.ts`, `dev-proxy.ts`, `docs/`, and the repository's script tests | |

## Non-negotiable rules

The two ground rules come before every other requirement. A change that breaks a rule here is a
decision for the maintainer, never an implementation detail.

1. **References are references only.** `../references/react-gantt` is studied to understand
   features, behaviour, edge cases and how things work. **Nothing is copied from it**: no code, no
   files, no types, no tests, no CSS, no docs text, no API copied as is, not even "adapted" or
   translated snippets. The model, API, primitives and implementation are Fragiola's own. Upstream
   tests and issues describe behaviour that our own tests reproduce ([`docs/survey.md`](docs/survey.md)).
   `packages/core/tests/guard.test.ts` fails on a header claiming a port.
2. **Light and fast, as a habit** (`../guidelines/architecture/size-and-performance.md`): no
   duplication (one code path per behaviour, reuse the core's), no heavy logic where simple logic
   works, zero runtime dependencies in the core, ESM only, `"sideEffects": false`, every optional
   behaviour an opt-in feature on its subpath so an unused feature is tree-shaken; work
   proportional to the change, never to the state; fine-grained identity so adapters re-render
   only what changed; no layout reads in hot paths; pointer and scroll work batched on
   `requestAnimationFrame` of the root's `defaultView`; rows, time cells and links virtualised.
   There are **no numeric size or timing limits** and no size gate: `pnpm size` and `pnpm bench`
   are reports. Work never stops, is refused or waits on a question because of its size; the
   deterministic work-count tests guard the hot paths' behaviour.
3. **Core rules** (`packages/core/tests/guard.test.ts`): no framework import, no global `document`,
   `window`, `requestAnimationFrame`, `ResizeObserver`, timers or `crypto` (everything through the
   root's `ownerDocument` / `defaultView`), no `Date` object (strict parsers and `Date.UTC`
   arithmetic only), nothing only Node has, no `any` in exported declarations, no CSS class names,
   no text, and no `.style` outside `src/engine/structural-style.ts`.
4. **The model API** (`../guidelines/architecture/model-api.md`): plain, frozen, JSON-shaped state;
   every change a command through the bus; every question a key on `run`, `can`, `check`, `get`,
   `is`. The model and the engine expose exactly their verbs plus `use`, `subscribe`, `dispatch`
   (model) and `subscribe`, `adapter` (engine); guard tests keep both surfaces exact.
5. **App policy stays in the app**: no task editor or modal, toolbar, context menu, tooltip,
   link-delete button, list/chart resizer, display mode, fullscreen, theme, undo/redo, persistence
   or translation in a package. They are copyable example code, from the React Epic.

## Decisions (D1–D27)

From Epic #6. Each was settled before the code; the names below are the final ones.

- **D1 Packages.** `@fragiola/gantt` (core), then `@fragiola/gantt-react`, `-vue`, `-angular`, all
  at `0.0.0` in the repo, each adapter re-exporting the core (`export *`) and depending on it with
  `workspace:*` (published as the exact version). Slug `gantt`, title "Gantt", namespace `Gantt`
  (`Gantt.Root`, …). Dev port **5197** (5196 is `query-builder`'s).
- **D2 Feature registry from the first feature** (`../guidelines/architecture/features.md`,
  data-grid's form). The core holds the document, tasks, links and settings, the date engine and
  the time scale, the summary roll-up, expand and collapse, the layout and the virtual window, the
  task and link commands with their rules, the treegrid keyboard and the viewport. Every other
  capability is a feature, a factory on its own subpath:

  | factory | subpath | what it does |
  | --- | --- | --- |
  | `selection()` | `/selection` | single or multiple selection, click modifiers, Space, Shift+arrows |
  | `drag()` | `/drag` | move, resize start and end, progress, by pointer and keyboard |
  | `linking()` | `/linking` | links drawn by pointer and keyboard |
  | `zoom()` | `/zoom` | zoom levels, Ctrl/Cmd+wheel and pinch anchored at the pointer |
  | `workingTime()` | `/working-time` | working days, hours and exceptions; working durations |
  | `scheduling()` | `/scheduling` | auto-scheduling over the links, with `lag` and `manual` |
  | `criticalPath()` | `/critical-path` | the critical path and slack; requires `scheduling` |
  | `baselines()` | `/baselines` | a baseline per task, and its bar |
  | `reorder()` | `/reorder` | reorder, indent and outdent, by pointer and keyboard |

  The names a feature owns (commands, `get`/`is` keys, task, link and settings fields, root props)
  are a table in the core (`FEATURE_KEYS`, `src/features/keys.ts`): an uninstalled feature's
  command is `not_found` naming it, and its field in a document is a validation issue naming it,
  never dropped. The bundle guard (`scripts/check-features.ts`, run by `pnpm build`, with a
  planted-import test) keeps every feature's code out of the main entry. No feature needs a
  `/local` derivation.
- **D3 Document.** `{ version: 1, tasks: GanttTask[], links: GanttLink[], settings? }`, JSON-shaped,
  frozen, validated: `createGanttModel` throws a `GanttValidationError` with `issues` (each with its
  JSON path); `validateGantt(json)` returns them. `model.get("gantt-json")` round-trips stably.
  - **Ids are strings** (a number is an issue); missing ids are generated at load with the
    injectable `createId`; no global `crypto`.
  - **Tasks are a flat array** with `parentId?` (absent at the root); sibling order is array order;
    the core keeps the children lists.
  - **A task:** `id`, `parentId?`, `type: "task" | "summary" | "milestone"`, `start`, `end`
    (exclusive), `progress?` (0–1), `expanded?` (default `true`), `manual?`, `kind?` and `data?`
    (narrowed by the `Types` registry on `kind`), the flags `editable`, `movable`, `resizable`,
    `linkable`, `deletable`, and `baseline?` (with `baselines()` only).
  - A `summary`'s dates are **derived** from its descendants (dates written on one are an issue; a
    summary with no dated descendant has no bar). A `milestone` has `start` only. A `task` needs
    `start` and `end`, `end > start`.
  - **A link:** `{ id, fromTaskId, toTaskId, type: "finish-to-start" | "start-to-start" |
    "finish-to-finish" | "start-to-finish", lag? }`; `lag` exists only with `scheduling()`. Links
    join tasks and milestones (a summary end is "later").
  - **Issues, never repaired:** a self-link, a duplicate link (same from, to and type), a dependency
    cycle, a missing task, a parent cycle, a parent that is not a summary.
  - **Settings:** `timeZone` (IANA or `"UTC"`, default `"UTC"`), `locale`, `firstDayOfWeek`,
    `scales` (rows of `{ unit: "hour" | "day" | "week" | "month" | "quarter" | "year", step }`, top
    to bottom), `cellWidth` (integer px per cell of the lowest scale), `rowHeight` (integer px,
    fixed in v1), `snap` (`{ unit, step }`, default the lowest scale's), `range?` (`{ start, end }`,
    derived when absent), `readonly`; `workingTime` with `workingTime()`.
- **D4 Dates** (`../guidelines/decisions.md#date-time`: zero dependencies, `Intl` only, no Temporal
  polyfill). A day-precision value is `YYYY-MM-DD`; a timed value is RFC 3339 with its offset; ends
  are exclusive (a one-day task is `2026-12-01` → `2026-12-02`; an inclusive display is the app's
  `end - 1 day`). Internally a value is a number on the **wall-clock axis** of `settings.timeZone`
  (the zone's wall clock written as UTC milliseconds), so every day is 24 hours long on the axis and
  the scale never needs a zone. Zone offsets come from `Intl.DateTimeFormat#formatToParts`, cached
  per zone and quarter hour; wall clock → instant uses `"compatible"` disambiguation. **A document
  of day-precision values never touches the zone code.** A move by whole days keeps the wall clock;
  a time delta is an instant delta. Scale labels are `Intl` parts (data, never text). Tests force
  `TZ` and run under `UTC`, `America/Sao_Paulo`, `America/New_York`, `Europe/London`,
  `Australia/Lord_Howe` and `Pacific/Apia`.
- **D5 Glossary.** A **task** (leaf), a **summary task** (has children; derived dates), a
  **milestone** (a point in time); a **link** runs from its **predecessor** (`fromTaskId`) to its
  **successor** (`toTaskId`); the **task list** (treegrid columns) and the **timeline** (scale and
  bars); a **scale** has **cells**, a **row** shows one visible task, a **bar** draws a task in its
  row; the **range** is the time span shown, the **window** the visible part (rows × time); a task
  is **expanded**, **selected**, **focused**, **grabbed** (keyboard drag) and **critical**.
- **D6 View state is model state, not document.** The range (derived from the tasks plus one unit
  of the top scale on each side when `settings.range` is absent; a last milestone counts with its
  own date), the scales and the cell width are model state (`get("range")`, `get("scales")`,
  `get("cell-width")`), and so is the zoom level, so an AI can zoom without a screen. Scroll and
  viewport size are engine state.
- **D7 Commands** (`<entity>.<verb>`, ids `<entity>Id`), with `defineCommand`, JSON Schemas and
  descriptions, listed by `model.get("commands")`; `site/docs/api/commands.mdx` is generated
  (`pnpm check:commands`). Core: `task.add`, `task.update` (a partial merge; `null` removes an
  optional field; unknown fields are never dropped), `task.move` (`{ taskId, start }` keeping the
  duration, or `{ taskId, delta: { days?, minutes? } }`), `task.resize` (`{ taskId, edge, to }`),
  `task.set-progress`, `task.remove` (the branch and every link touching it), `task.set-expanded`,
  `task.set-data`, `task.set-flags`, `link.add`, `link.update`, `link.remove`, `settings.set`,
  `view.set-range`, `batch`. Features: `selection.set`; `task.reorder`, `task.indent`,
  `task.outdent`; `task.set-baseline`, `project.set-baseline`; `zoom.set`, `zoom.in`, `zoom.out`;
  `project.schedule`.
- **D8 Edit rules live in the commands.** Most specific wins (the task's own flag → its `editable`
  → `settings.readonly`); `readonly` refuses every editing command (`refused`, reason `readonly`),
  and `model.can` / `check` answer the same. Moving a summary moves its whole subtree by the same
  delta in one step; resizing a summary or a milestone is `refused`. Nonsense is refused, never
  repaired: `end <= start` is `invalid_payload`. `link.add` refuses a self-link, a duplicate and a
  cycle (`refused`, reason `cycle`; a DFS from the successor, O(reachable)).
- **D9 The summary roll-up is incremental.** A summary's span is the min and max of its dated
  children; a change recomputes only its ancestors (a child extending an extreme is O(1), one
  leaving an extreme rescans that parent's children). A summary never commits mid-gesture.
- **D10 Layout is model state and pure arithmetic.** `get("rows")` (the visible tasks; cached,
  invalidated only by structure or expand changes) and `get("row-index-by")` (O(1));
  `x(t) = (t - range.start) * pxPerMs`, rounded to integer pixel edges, so cell widths are integers
  and a row's widths sum to its span; `get("bar-by")` (`{ taskId, inlineStart, width, row, kind }`)
  memoised on the task's identity; `get("link-path-by")` (an orthogonal path of logical points)
  memoised on both bars' identities; `get("scale-cells", { from, to })` (each scale row's cells in a
  window of the axis, an upper row's first cell starting before it).
- **D11 Virtualization in the core.** The engine holds the viewport (scroll offsets and size,
  measured through the host's `ResizeObserver`), and gives `window`, `visible-rows`,
  `visible-cells` and `visible-links` with overscan. Links are culled through an interval index on
  their row spans, built lazily, rebuilt on structural change: a scroll frame visits only candidate
  links. The scroll position survives a height change and a new model.
- **D12 One treegrid across the list and the timeline.** One scroll container holds the rows; each
  row is one `role="row"` element with the list's gridcells and one timeline gridcell holding the
  bar. List cells are sticky at `inset-inline-start`, the scale header sticky at the block start,
  so the list and the chart can never drift. `role="treegrid"` with `aria-rowcount` and
  `aria-colcount`; rows carry `aria-rowindex`, `aria-level`, `aria-posinset`, `aria-setsize` and
  `aria-expanded` (summaries). Keyboard (APG treegrid, one tab stop, roving focus): Up/Down rows,
  Home/End the first and last cell, Ctrl+Home/End the first and last row, PageUp/PageDown a page,
  Right expands a collapsed summary or moves into its cells, Left collapses it or moves to the
  parent; from the last list cell, Right enters the timeline cell. Every name is the app's.
- **D13 Logical geometry.** Time follows the inline axis (in RTL it runs right to left); bars use
  `inset-inline-start` and `inline-size`; link paths are logical points (`inline`, `block`), and the
  engine mirrors the links' SVG with a structural `transform` when the root's computed `direction`
  is `rtl`. Unlike Flow's diagram exception: a Gantt's time axis is reading order.
- **D14 Gestures on Pointer Events.** The engine's own drag machinery, with pointer capture; a
  feature's press hook returns a gesture object `{ move, end, cancel }` and the engine owns capture,
  Escape, `pointercancel`, a lost capture and a missed release. A mouse drag starts after 4 px;
  touch needs a long press (`longPressDelay`, 500 ms) unless the bar is focused; a press that never
  becomes a drag is a tap (`task-click`, `link-click` events). Hit-testing is arithmetic (no DOM
  reads in `move`); moves are coalesced on rAF; autoscroll near the edges. During a gesture the
  model is not changed: the preview is engine state (`drag-preview`), and the drop runs **one**
  command; `model.can` marks a refused candidate (`data-refused`).
- **D15 `drag()`.** The bar body moves; `resize-handle` (`data-edge="start|end"`) and
  `progress-handle` are parts the app renders on the bar. Snapping to `settings.snap` (over working
  time with `workingTime()`); a resize from the start moves freely over many cells. Keyboard on a
  focused bar: Space grabs (`data-grabbed`), Left/Right move one snap step, Shift+Left/Right resize
  the end, Alt+Shift+Left/Right the start, Enter drops (the same command as a pointer drop), Escape
  cancels. Announcements are engine events the app feeds into its own live region.
- **D16 `linking()`.** Drag from a `link-handle` (`data-end="start|finish"`) to another bar's
  handle or body (the nearer end); the ends decide the type; the preview is engine state and
  `model.can("link.add")` marks a refused target. Keyboard: Enter on a focused bar (or handle)
  starts linking; Up/Down pick the target row, Left/Right its end, Enter creates, Escape cancels.
- **D17 `zoom()`.** `zoom({ levels: [{ scales, cellWidth, minCellWidth, maxCellWidth }] })`;
  Ctrl/Cmd+wheel and trackpad pinch anchored at the pointer's time (the date under the pointer stays
  under it); wheel deltas normalised (pixel, line, page) and coalesced once per frame with a capped
  rate; within a level `cellWidth` steps as an integer, crossing a bound switches the level.
- **D18 `workingTime()`.** `settings.workingTime: { weekdays, hours?, exceptions? }`. Durations
  count working time (a move keeps the working duration; a resize snaps to working boundaries;
  `task-duration-by` reports working minutes). A per-weekday mask, an exception map and cumulative
  working minutes per day built lazily over the range: a duration is O(1) after warm-up, the cache
  O(days in range). Scale cells get `nonWorking` (`data-non-working`).
- **D19 `scheduling()`.** As soon as possible over the links, with a signed `lag` (in minutes;
  working minutes with `workingTime()`). For each link type the successor's start or end is at
  least the predecessor's start or end plus lag. A state rule after every command reschedules
  **only the changed tasks' successor closure**, in topological order, in the same step (one
  event). `manual: true` tasks are never moved; mode `"push"` (default) only pushes later,
  `"strict"` also pulls successors to their earliest date. A full pass: `project.schedule`, and the
  option `scheduleOnLoad`. Cycles cannot exist, so every pass terminates.
- **D20 `criticalPath()`** (requires `scheduling`): a forward and a backward pass, O(T+L), memoised
  on the state and computed only when asked (`get("critical-tasks")`, `is("task-critical")`,
  `is("link-critical")`, `get("task-slack-by")`); `data-critical` on parts.
- **D21 `baselines()`.** The task field `baseline?: { start, end }`, `task.set-baseline`,
  `project.set-baseline` (a snapshot of every task, one step), `get("baseline-bar-by")`.
- **D22 `reorder()`.** `task.reorder` (`{ taskId, to: { parentId?, index } }`), `task.indent`,
  `task.outdent`, moving the whole branch; a move into the task's own descendants is refused. A row
  drag shows a drop indicator `before | after | inside` (engine state, `data-drop-position`);
  keyboard on a focused row: Alt+Up/Down move, Alt+Right/Left indent and outdent.
- **D23 `selection()`.** `selection({ mode: "single" | "multiple" })`, `selection.set`,
  `get("selected-task-ids")`, `is("task-selected")`; click, Ctrl/Cmd+click and Shift+click; Space
  toggles on a focused row and Shift+Up/Down extend; a controlled `selected` root prop.
- **D24 Part attributes.** `data-gantt-part` on every element (`root`, `scale`, `scale-row`,
  `scale-cell`, `rows`, `row`, `cell`, `toggle`, `timeline-cell`, `bar`, `progress`,
  `resize-handle`, `progress-handle`, `link-handle`, `links`, `link`, `baseline`, `drag-preview`,
  `link-preview`, `drop-indicator`; the adapter Epics fix the final list); `data-gantt-path`
  (`/0/2`) on rows and bars, `data-task-id` on rows and bars, `data-link-id` on links; `data-date`,
  `data-time` (hour units) and `data-unit` on scale cells. Boolean state present or absent:
  `data-expanded`, `data-summary`, `data-milestone`, `data-selected`, `data-focused`,
  `data-critical`, `data-dragging`, `data-grabbed`, `data-refused`, `data-readonly`,
  `data-non-working`, `data-today`. The records come from core keys (`row-attributes-by`,
  `bar-attributes-by`, `cell-attributes-by`), so every adapter is identical.
- **D25 Clock and ids.** `createGanttModel(json, { now?, createId?, features? })`; "today"
  (`get("today")`, `data-today`) reads the injected clock; the engine schedules its refresh at the
  next midnight through the root's `defaultView`.
- **D26 Ecosystem decisions** written in `../guidelines` by this Epic: the part and position
  attributes of a tree that is also a timeline; logical link geometry; one treegrid, one scroll
  owner and sticky list cells; the working-time and scheduling model; a size gate (`size-budgets.json`,
  superseded on 2026-11-29: no budgets, the guidelines revised); contract v1.8 (v1.9 since Issue #22); the gantt row and dev port 5197.
- **D27 Toolchain**, pinned to the newest sibling (`../calendar`) and re-checked as published at
  least 7 days before: pnpm 12.21.0, Node >= 24, TypeScript 7.0.2, tsdown 0.23.7, Vite 8.3.8,
  Vitest 5.1.0, Biome 2.6.7, jsdom 31.0.1, publint 0.3.25, `@arethetypeswrong/cli` 0.18.5,
  `@changesets/cli` 3.0.3, Playwright 1.65.1; TypeScript 6.0.3 where `vue-tsc` needs it
  (`packages/vue`, `examples/vue`: vue-tsc 3.3.14 does not run on TypeScript 7) and where the
  Angular compiler needs it (`packages/angular`, `examples/angular`: ngc and ng-packagr support
  `typescript >=6.0 <6.1`); Angular 22.2.6, `@angular/build` 22.2.7, ng-packagr 22.2.6,
  `@analogjs/vite-plugin-angular` and `@analogjs/vitest-angular` 2.9.7, rxjs 7.8.2 (Calendar's pins).

### Decisions taken during implementation (Epic #6)

- **The wall-clock axis (D4).** Every time value is a number on the display zone's wall clock
  written as UTC milliseconds: days are always 24 hours long, the scale needs no zone, and a
  day-precision document never reaches `Intl`. Consequence: inside a repeated DST hour a written
  value folds to the earlier instant (tested). Offsets are cached per quarter hour, not per hour:
  Lord Howe's transitions fall on half hours.
- **Names fixed.** Model keys: `task-by`, `link-by`, `children-by`, `rows`, `row-index-by`,
  `settings`, `scales`, `cell-width`, `row-height`, `range`, `axis`, `task-span-by`,
  `task-duration-by`, `bar-by`, `link-path-by`, `task-links-by`, `links-in-rows`, `scale-cells`,
  `today`, `gantt-json`, `commands`, `row-attributes-by`, `bar-attributes-by`,
  `link-attributes-by`, `cell-attributes-by` (scale cells), `root-attributes`; `is`:
  `task-expanded`, `task-visible`, `readonly`. Engine keys: `viewport`, `window`, `visible-rows`
  (`{ index, row }`, the focused row pinned), `visible-cells`, `visible-links`, `focus`,
  `gridcell-attributes-by` (list and timeline cells: role, tabindex, `aria-colindex`),
  `row-attributes-by`, `bar-attributes-by`, `root-attributes`, `links-transform`; actions
  `scroll-to`, `focus-task`; events `change`, `task-click`, `link-click`, `announce`. The
  features' keys are in `FEATURE_KEYS` (`src/features/keys.ts`).
- **`task.move`** takes `{ taskId, start }` or `{ taskId, delta }` (one of them, checked); with
  `workingTime()` a moved start lands on working time. `task.update` writing dates asks
  `movable`/`resizable` too; a summary's move and a branch's removal ask every task they take.
- **Refusal reasons** are words: `readonly`, a flag name, a task type (`summary`, `milestone`,
  `task`), `not-summary`, `has-children`, `linked`, `no-dates`, `self`, `duplicate`, `cycle`,
  `descendant`, `no-summary`, `root`.
- **`lag` is in minutes** (working minutes with `workingTime()`); `indent` needs the previous
  sibling to be a summary (a task is never turned into one); `selection()` defaults to multiple.
- **No feature needs a `/local` derivation**; the default chords are D15, D16, D22 and D23's.
- **The gesture machinery** (`src/engine/gestures.ts`) is imported only by the drag features: an
  app without one ships none of it. The click after a gesture's release is dropped; a press
  clears that.
- **Keys typed in the app's own fields** (`input`, `textarea`, `select`, contenteditable) are
  theirs: the engine ignores them (E34).
- **The size gate bundled each entry** with the build's rolldown, minified and gzipped (superseded
  on 2026-11-29: the gate, its budgets and that measure were removed; `pnpm size` is the report).

### Size budgets: superseded (maintainer decision, 2026-11-29)

Epic #6 shipped per-entry gzip budgets (`size-budgets.json`, a gate in `pnpm size`, the main entry
raised to 17 KB) and per-bench timing targets. The ecosystem guidelines were revised on 2026-11-29:
light and fast is a habit, not a number (ground rule 2). The budgets, the gate and the targets were
removed (Epic #19); the main entry measured 16.6 KB (bundled, min + gzip) at the time.

## Hot paths

At 10k tasks and 10k links, each hot path has a bench in `packages/core/tests/**/*.bench.ts` (a
report: it prints its median) and, where the domain allows, a deterministic work-count test, which
is the test that guards it:

| hot path | work-count test |
| --- | --- |
| model load | |
| scale cells of a 3-row scale, 4000 px | cells = those in the window + one per upper row |
| layout of the visible window | items visited ≤ window rows + candidate links |
| one drag frame | the preview touches only the bar, its links and its ancestors |
| one task update | tasks visited ≤ ancestors + their children rescans; never O(n) |
| one scroll frame | links visited ≤ candidates from the interval index |
| zoom step | |
| `project.schedule` over 10k chained tasks | linear: visits = T + L |
| incremental schedule after one move | visits = the successor closure only |
| critical path at 10k | memoised: a second read visits 0 |

**React.** `pnpm size` reports `@fragiola/gantt-react` too: at the end of Epic #10 its main entry
measured 4.29 KB bundled, min + gzip, without the core and React (`/drag` 0.35 KB, the re-export
entries a few bytes). The deterministic tests guard its hot paths (`packages/react/tests/render-counts.test.tsx`,
in `pnpm test`): a drag frame renders only the dragged bar, its links and its ancestors' bars (and
the `DragPreview`); one `task.update` renders only that row; a scroll renders only the rows entering
the window; a stable children function keeps the rows memoised. The DOM of the stress chart (10k
tasks, 10k links) stays bounded by the viewport plus the overscan (jsdom there, the stress fixture
in a browser: `apps/playground/e2e/stress.spec.ts`, which also checks that a drag frame writes only
the dragged bar, its links and its summary).

**Vue.** `pnpm size` reports `@fragiola/gantt-vue` too: at the end of Epic #13 its main entry
measured 5.9 KB gzip and 3.3 KB min + gzip (the built file, without the core and Vue; `/drag` 0.9
and 0.6 KB). `packages/vue/tests/render-counts.test.ts` (in `pnpm test`) holds the same cases as
React's, counted on Vue's mounts and updates with a template's (stable) slots: a drag frame renders
only the dragged bar and its summary's, their link and the `DragPreview` (Vue's counts are React's
or fewer: the bar's `Progress`, whose value did not change, does not render); one `task.update`
renders that row's slot alone; a scroll renders only the rows entering the window; a render
function's new slot re-renders every row, a stable one none; the stress chart's DOM stays bounded.

**Angular.** `pnpm size` reports `@fragiola/gantt-angular` too (ng-packagr's partial compilation,
the core and Angular excluded): at the end of Epic #16 its main entry measured 5.6 KB min + gzip
and its `internal` entry 2.3 KB (`/drag` 1.1, `/linking` 0.9, `/selection` 0.8, `/reorder` 0.7,
`/baselines` 0.6 KB). `packages/angular/tests/render-counts.test.ts` (in `pnpm test`) holds React's
cases, counted on the views Angular checks (a probe per template) and the elements it writes (a
`MutationObserver`): a drag frame checks only the dragged bar's and its summary's views and the
preview's, and writes only them and their link; one `task.update` checks only that row's view
(and its bar's, whose state holds the task); a scroll checks only the rows entering the window; a
check of the app's template that holds the chart checks the window's views (as embedded views
are, so app state a row reads is never stale) and writes nothing; the stress chart's DOM stays
bounded.

**Reads (Epic #34).** Renders were fine-grained, reads were not: every part read its slice again
on every bump. Now each engine `"change"` carries a `ViewChange` (`window`, `layout`, `focus`,
`preview`, and the `tasks` a focus or a preview touches; none: anything), and each adapter keeps
the last changes in the core's `createViewLog`: a part reads its slice again only when `affects`
says a change since its last read can change it, by the part's scope (`window`, `layout`, `row`,
`bar`, `link`, `preview`, `model`; a commit reaches every part). React's store skips the read in
`useSyncExternalStore`'s snapshot; Vue and Angular gate each slice's computed with one that
changes only on an affecting change (the slice keeps the props and inputs it read). The read-count
tests (`packages/{react,vue,angular}/tests/read-counts.test.*`, in `pnpm test`) count the
adapters' reads of the engine's keys and the model's attribute and path keys: a drag frame reads
the dragged bar, its links and the preview (no scale cell's attributes, no other row, no
collection); a scroll step reads the collections and the parts entering the window; Angular's host
check reads nothing. `packages/angular/tests/pool.test.ts` pins the pool: a warm scroll creates
no root view, the root views alive stay bounded, a warm step makes at most four views per
entering row and no injector, and a destroyed chart leaves no root view (Epic #39).

**The examples' perf spec** (`examples/shared/e2e/perf.spec.ts`, Chromium, the CPU throttled 4×,
the median of 3 runs) is a report: it records each measure (the HTML report, the run's output) and
fails for no time. Measured at the end of Epic #10 (production build): a drag of
drag-resize-progress at a frame p95 of 16.7 ms and its drop seen in 15 ms; a scroll of the 10k-task,
10k-link large project with no long task; a zoom step painted in 39 ms. The sticky list cells inside
the one two-axis scroller (the core Epic's risk) hold up: the fallback (two scrollers with one
owner) is not needed.

## Commands

| command | does |
|---|---|
| `pnpm install` | install dependencies (pnpm 12.21.0, `packageManager`) |
| `pnpm check` | Biome lint + format (non-mutating), `check:layout`, then `check:commands` |
| `pnpm check:layout` | the source layout check (`scripts/check-layout.ts`): every tracked name kebab-case, a package's `src/` root holds only its entries |
| `pnpm check:commands` | builds the core, then `packages/core/scripts/generate-command-docs.ts --check`: fails when `site/docs/api/commands.mdx` drifts from the catalogue (`pnpm --filter @fragiola/gantt generate:commands` rewrites it) |
| `pnpm check:docs` | the docs' code check (`scripts/check-doc-snippets.ts`, also run by `pnpm test` through `site/tests/doc-snippets.test.ts`): every `tsx`/`ts`/`vue` block of `site/docs` and every Angular `html` template compiles, React's and the shared ones with tsc, Vue's with vue-tsc, Angular's with ngc and strict templates, in scratch projects inside the packages; a fragment (`{/* fragment */}` on the line before its fence) compiles in a generated host that declares the names of a part's context it uses, an `html` block as the template of a generated standalone component importing `GANTT`; a block that cannot compile even so opts out with `{/* nocheck: <reason> */}` (listed with its reason and counted; one without a reason fails) |
| `pnpm check:fix` | Biome check with auto-fix |
| `pnpm typecheck` | `pnpm -r typecheck` (TypeScript 7, no emit; `vue-tsc` on TypeScript 6 in `packages/vue` and `examples/vue`, the templates and `tests/types/*.vue` included; `ngc` with strict templates on TypeScript 6 in `packages/angular` and `examples/angular`, the tests and `tests/types/` included) |
| `pnpm test` | Vitest: the core's suite once per forced host zone (`core (TZ=UTC)`, `America/Sao_Paulo`, `America/New_York`, `Europe/London`, `Australia/Lord_Howe`, `Pacific/Apia`; node, jsdom per file with a docblock), and `site` (the repository's script tests, the docs' code check among them) |
| `pnpm bench` | the hot paths' benches (`packages/core/tests/**/*.bench.ts`, the `core (TZ=UTC) (bench)` project): each prints its median, a report that never fails for time |
| `pnpm build` | `pnpm -r build` (tsdown; ng-packagr for `packages/angular`, then its `scripts/check-dist.ts`), then `scripts/check-dts.ts` (no `any` in the built declarations) and `scripts/check-features.ts` (the bundle guard) |
| `pnpm size` | the bundle report (`scripts/size-report.ts`: every built file raw, gzip and min + gzip), a report that never fails for size; after `pnpm build` |
| `pnpm check:package` | builds and packs the packages with pnpm, checks the packed `exports` (dist-only, the repo's without the source condition), runs `publint --strict` and `attw --profile esm-only`, checks every feature subpath is packed, installs the core's tarball in a scratch project that imports every entry and loads a model with every feature, and installs the React tarball (the core's standing in for its dependency) in a scratch Vite + React app that renders every primitive and feature part, typechecks strictly and builds, and the Vue tarball in a scratch Vite + Vue app of single-file components (`typedGantt`, `v-model:selected`, every part, and the plain `Gantt.Root` inferring its features) checked by vue-tsc and built, and the Angular tarball in a scratch zoneless Vite + Angular app of standalone components (`GANTT`, every feature's directives, the typed root, `[(selected)]`, the templates' contexts) checked by ngc with strict templates and built |
| `pnpm changeset` | adds a changeset: every PR that changes what a package ships carries one; every package is in one `fixed` group (`@fragiola/*`) |
| `pnpm release:version` | `changeset version`: only the release workflow runs it (`.github/workflows/release.yml`). Releasing: `docs/releasing.md` |
| `pnpm dev` | the playground (`apps/playground`, port 5173, `PLAYGROUND_PORT`): the examples in place with the five themes and their source, the scenarios with the Inspector, links to the fixtures |
| `pnpm e2e` | every Playwright suite, one app at a time (the playground's, then examples/angular's, examples/react's and examples/vue's, each against a production build of its embed: run `pnpm build` first) |
| `pnpm --filter examples-react dev` | the embed alone (port 5197, `PORT`; `?id=<slug>&theme=<name>`) |
| `pnpm site:export --base /gantt --out <dir>` | the site export (contract v1.9): builds the packages and the embed, writes the docs, the manifest and the project files, validates them; exits non-zero on any violation |
| `pnpm site:dev [--base /gantt] [--port 5197]` | the embed's dev server (hot reload, the packages' sources) behind one Node proxy (`site/dev-proxy.ts`) on port 5197, which `www` in dev proxies under `/gantt/embed/**`; it serves `manifest.json` and refuses another base |

## CI

`.github/workflows/ci.yml` (its comment header describes every job) runs on pull requests, on a
manual run and on a push to `main`, which runs only the `Trigger www build` job: every other job is
`if: github.event_name != 'push'` (Changesets: pull requests only) or needs one that is.

- **Checks:** `pnpm check`, `typecheck`, `test` (the work-count tests gate here), `build`, `size` (a
  report in the job summary), then `bench` (a report copied into the job summary). Neither ever
  fails for size or time.
- **Package:** `pnpm check:package`.
- **Changesets:** `pnpm changeset status --since=origin/<base>`, pull requests only, skipped for
  `changeset-release/*`.
- **Changes:** `node scripts/e2e-suites.ts` (`fetch-depth: 2`, a diff against `HEAD^1` with
  `--no-renames`): docs only run none, an adapter's package or examples app only its suites,
  anything else every suite. An allow-list of what may skip.
- **E2E (playground)** and **E2E (examples react)** / **E2E (examples vue)** / **E2E (examples
  angular)** (one matrix job per examples app), in `mcr.microsoft.com/playwright:v1.65.1-noble`
  as user 1001 (no browser install), when Changes selects them; the examples' job builds the
  packages first (the embed is built against `dist`); the perf spec runs last, alone.
- **Site export:** `pnpm site:export --base /gantt --out "$RUNNER_TEMP/site-export"`, validated the
  way www's deploy runs it.
- **Trigger www build:** on a push to `main` only, a `repository_dispatch` of `project-updated`
  (`client_payload[slug]=gantt`) to `fragiola/www` with the `WWW_DISPATCH_TOKEN` secret (the
  user's: a fine-grained token with Contents read & write on fragiola/www); the step is skipped,
  not failed, without it.

`site/tests/ci-workflow.test.ts` keeps this shape: a push runs only `Trigger www build`, which is
skipped without the secret.

## Releasing

**Releasing is a merge.** Changesets versions the four packages together (one `fixed` group) and
`.github/workflows/release.yml` publishes them over npm trusted publishing (OIDC, provenance, no
token) when the Version Packages PR is merged. A PR that changes what a package ships
(`changedFilePatterns` in `.changeset/config.json`) adds a changeset (`pnpm changeset`); while
`0.x`, a break is a `minor`, anything else a `patch`. Never run `npm`, `pnpm` or `changeset`
publish by hand: the stubs and `npm trust` of the first release are the maintainer's steps
(`docs/releasing.md`, which also covers adding a package and a failed publish).

## Repository layout

```
packages/core/      @fragiola/gantt   src/<domain>/ (document, dates, scale, schema, model, commands,
                                      state, layout, attributes, features, engine) and one folder per
                                      feature entry (selection, drag, linking, zoom, working-time,
                                      scheduling, critical-path, baselines, reorder); tests/ mirroring
                                      src/, tests/types/ (type fixtures), tests/guard.test.ts, the
                                      benches (*.bench.ts); scripts/generate-command-docs.ts
packages/react/     @fragiola/gantt-react  src/{root,rows,bar,links,scale,hooks,store,utils}/ and one folder
                                      per feature entry; tests/ (contract, render counts, behaviour,
                                      types, the surface)
packages/vue/       @fragiola/gantt-vue  src/{root,rows,bar,links,scale,composables,utils}/, context.ts,
                                      parts.ts, typed.ts and one folder per feature entry; tests/
                                      (contract, render counts, behaviour, server render, the
                                      surface, types/*.vue)
packages/angular/   @fragiola/gantt-angular  src/{root,rows,bar,links,scale,inject,utils}/ and public-api.ts
                                      (the main entry), internal/ (the entry the others share), one
                                      ng-packagr secondary entry per feature (selection/, drag/, …,
                                      each with directives/ and public-api.ts), scripts/check-dist.ts;
                                      tests/ (contract, render counts, behaviour, server render, the
                                      surface, types/)
apps/playground/    playground        src/{shell,inspector,fixture,scenarios}/, fixtures/{bare,
                                      interaction,stress}/, e2e/ (a11y, keyboard, pointer, stress,
                                      shell)
examples/shared/    examples-shared   src/{meta,themes,embed}/, scripts/ (finder, manifest, loaders),
                                      e2e/ (smoke, themes, iframe, perf, examples/<slug>.spec.ts)
examples/react/     examples-react    src/examples/<slug>/ (index.tsx, styles.ts), _kit/, src/embed/,
                                      the vendored Fragiola UI (src/components, src/lib, src/styles)
examples/vue/       examples-vue      src/examples/<slug>/ (index.vue, styles.ts, sibling SFCs), _kit/,
                                      src/embed/, the kit over Reka UI (src/components) wearing the
                                      vendored classes (src/lib, src/styles copied from React's)
examples/angular/   examples-angular  src/examples/<slug>/ (index.ts, styles.ts, sibling components),
                                      _kit/, src/embed/ (zoneless), the kit of standalone directives
                                      and components (src/components) wearing the vendored classes
                                      (src/lib, src/styles copied from React's)
site/               site              project.json, examples.json, export.ts, contract.ts, sources.ts,
                                      dev.ts, dev-proxy.ts; docs/ (every page, config.json;
                                      api/commands.mdx generated); tests/ (contract, docs reference,
                                      frameworks, dev proxy, CI workflow, layout, e2e selection,
                                      bundle guard, package check, docs' code)
scripts/                              check-layout, check-dts, check-features, check-package, check-doc-snippets,
                                      e2e-suites, source-condition, exported-names, built-files,
                                      minify, size-report
docs/                                 survey.md (the reference's behaviour notes, our own words);
                                      releasing.md (the release runbook)
.changeset/                           config.json and the pending changesets (one `fixed` group)
.github/workflows/  ci.yml            the checks, Package, Changesets, the E2E suites, Site export
                    release.yml       Version Packages PR, then pack, check --tarballs and publish
                                      over OIDC from the `npm` environment
```

## Provenance

`../references/react-gantt` (**SVAR React Gantt 2.8.3**, MIT community edition, GPLv3 before
2.4.3; its PRO features are commercial, and its store `@svar-ui/gantt-store` is closed and not in
the checkout) is a **read-only behaviour reference**. Its features, behaviour, edge cases and
changelog were studied; **no code, file, type, test, CSS or docs text is copied or ported**, not
even adapted or translated (ground rule 1). Every algorithm (date math, scale cells, summary
roll-up, link routing, scheduling, critical path, gesture mapping) is written fresh from the
behaviour description. Left behind on purpose: its PRO features beyond their public description,
its store, its API shapes (action names, task fields, link type codes), its UI components, CSS,
themes and strings. [`docs/survey.md`](docs/survey.md) holds the feature map and the upstream edge
cases (E1–E51), each reproduced by a test of ours. No file in this repository comes from
`references/`.

Code reused from another Fragiola project carries the header `// From <Project>
(fragiola/<project>, <path>), same author and licence.` (or "Shaped like …" when only the structure
is reused).

## Conventions

- Biome: 4-space indent, double quotes, LF, trailing newline, organized imports.
- **Source layout** (`../guidelines/repository.md#source-layout`; `pnpm check:layout` enforces it):
  kebab-case names (the kebab-case of the main export); a package's `src/` root holds only its
  entries; the core has one folder per domain and one per feature, and its `tests/` mirror `src/`.
  No barrel files.
- TypeScript strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`.
- Pin dependencies to exact versions published at least 7 days ago (`npm view <pkg> time`).
- Commits are gitmoji-conventional (`✨ feat(core): …`, `🐛 fix(core): …`, `✅ test(core): …`,
  `🔧 chore: …`, `👷 ci: …`, `📝 docs: …`). Branches `<type>/epic-<n>-…`, worktrees under
  `.worktrees/`.
- Code, docs, commit messages, issues and pull requests in English.
- The repository is public. The packages are published on npm by the release workflow only
  ([Releasing](#releasing)).

## Type safety

- **No `any` in public types**: the guard test checks the core's exported declarations, and
  `pnpm build` the emitted `.d.ts` (`scripts/check-dts.ts`).
- **Data is typed by the registry**: `createGanttModel<Types>(json)`; a task's `data` narrows on its
  `kind`. Payloads are typed by the installed features.
- **Result objects, not throws**: a command returns `{ ok: true, value } | { ok: false, error }`;
  only loading an invalid document throws (`GanttValidationError`).
- **Schemas and types are tested together** (`packages/core/tests/types/`), and type fixtures with
  `@ts-expect-error` mark what must not compile.

### Decisions taken during implementation (Epic #10)

- **Feature parts are named exports of their entries** (`import { ResizeHandle } from
  "@fragiola/gantt-react/drag"`), as Calendar's, not members of `Gantt`: a namespace cannot span
  entries, and a part in the main entry would cost every chart its bytes. `Baseline` is in
  `/baselines` (it reads a baselines key).
- **The controlled root props are `selection()`'s** (`selected`, `onSelectedChange`), typed to
  compile only with `selection()` installed; the model and the engine are uncontrolled (a new
  `model` creates a new engine that keeps the scroll position).
- **The list's width and the header's height are the engine's measures** (`viewport.list`,
  `viewport.header`): the scale cells and the links' layer are offset by them, so the app sizes its
  list cells in CSS and never tells the chart. The engine re-measures on its own when the list's
  width changes (Epic #34): its one `ResizeObserver` watches the root and one rendered row's list
  cells and timeline cell (another row once that one has left the DOM), one full measure a frame.
- **Two core fixes found by the examples**: in a right-to-left page the treegrid's Left and Right
  follow the reading order (APG); `zoom({ level })` keeps a cell width given at load when the level
  it starts at holds it. Two core reads made O(1) for the parts' slices: a derived state's settings
  are resolved once, and the engine's window is kept while the view, the axis and the rows are the
  same. The core main entry measured 16.78 KB (a report).
- **The site export implements contract v1.9** (Issue #22, Epic #23: `CONTRACT_VERSION` `"1.9"`,
  `www`'s current revision) and accepts a newer `www` contract whose every newer version says it is
  additive (`additiveSince`, `site/contract.ts`). v1.9 adds the optional `project.json` `blocks`
  (a Blocks page) and a manifest example's `block`; the gantt uses neither, so a `/blocks` link is
  refused like `/create` ("no page", tested).
- **The examples copy Calendar's infrastructure** (the embed, overlay promotion, the vendored
  Fragiola UI and its vendor script, the manifest, the theme machinery), each file headed with its
  provenance; their content (the 23 examples, the themes' `--gt-*` shape tokens, the specs) is
  this repository's. Each theme hands its row height (`--gt-row-height`) to the model's
  `settings.rowHeight` (`_kit/theme.ts`).
- **Undo records commits through `model.subscribe`** (each event carries the state before and
  after), not through a middleware, which runs before the commit.

### Decisions taken during implementation (Epic #13)

- **The Vue adapter is Calendar's shape** (`../calendar/packages/vue`): `definePrimitive`,
  `renderElement` (`as`, the `#render` slot with `{ props, state, children }`, the consumer's
  attributes merged under the structural style), `MemoCall` and `memoSlot` (a template's stable
  slot calls one function for the part's life), the gantt ref with a reactive `value`, and
  `typedGantt<T, F>()` for templates, each file headed with its provenance. Structural lengths are
  `px` strings (Vue adds no unit to a number).
- **One `version` per root, a computed per slice.** The root bumps a `shallowRef` on every commit
  and every engine change; each part reads its slice through a computed kept while equal (`sameValue`,
  packages/react's rule), so it renders only when its slice changed. The model's frozen state is
  never made reactive. Vue's render counts are React's or fewer (a child does not render with its
  parent).
- **The engine is created in `setup`** (it is pure) and attached by the root's template ref; the
  root subscribes to the model and the engine on the client only (`onBeforeMount`): a server render
  subscribes to nothing. **Another model remounts the chart** (a keyed inner component, as
  Calendar's), and the new engine starts at the replaced one's scroll offsets.
- **The controlled root prop is `v-model:selected`** (with `@selected-change`), typed to compile
  only with `selection()` (the plain root infers the features since Epic #39; `typedGantt` too);
  the engine's events are `@task-click`, `@link-click` and `@announce`. Feature parts are named exports of their entries, as React's.
- **Every part's default slot receives its state** (`<Gantt.Row v-slot="{ selected }">`); there is
  no class or style function: a state look goes through `data-*` or the `#render` slot's `state`
  (the examples' `styles.ts` stay React's, called from `#render`). `Gantt.ScaleRow` takes the
  list's header cells in a `#start` slot (React's `render`).
- **`RowState` is an intersection** (as `BarState` and `CellState`): `TaskPartState` alone is
  invariant in the registry, so a registry's row state was not a `RowState`.
- **The previews teleport** (`Teleport`) into the rows' layer or the links' SVG (Vue takes the SVG
  namespace from the target).
- **The list-width limit** (the engine measured the list on a root resize or a commit only) was
  closed in the core by Epic #34: no display-modes example re-commits any more.
- **examples/vue** is Calendar's Vue app shape: the embed and overlay promotion are Calendar's
  Vue files, the kit runs on Reka UI (Fragiola UI's registry is React-only) wearing the classes
  vendored into examples/react (`tests/vendored.test.ts`), `switch` and `tooltip` written new; the
  examples are SFCs with React's ids, markup, names and `styles.ts`. Vue is a complete framework of
  the shared e2e suite (`COMPLETE_FRAMEWORKS`).
- **The docs show Vue** in `<Framework name="vue">` blocks beside React's on every page with
  framework code; `site/project.json` ships `["react", "vue"]`.

### Decisions taken during implementation (Epic #16)

- **The Angular adapter is Calendar's shape** (`../calendar/packages/angular`): standalone
  attribute directives on the app's own elements (`Gantt<Name>Directive`, selector and `exportAs`
  `gantt<Name>`), `GANTT` listing the main entry's, the part's attributes kept by an effect
  (`bindAttributes`: the core's record) and its structural style winning over the app's
  (`bindStructuralStyle`); no host binding reads a signal. Its layout is Calendar's too:
  `src/{root,rows,bar,links,scale,inject,utils}/` and `src/public-api.ts` for the main entry,
  `internal/` for what the entries share, and one ng-packagr secondary entry per feature at the
  package's root (`drag/`, …): a secondary entry's name is its folder's, so the Epic's
  `src/<feature>/` would have published `@fragiola/gantt-angular/src/drag`.
- **Collections are templates**, each entity's view a root view of its own (`SlotViews`, Calendar's):
  `ganttScaleItem` (`let-index="index"`), `ganttScaleRowItem` (`let-cell`), `ganttRowsItem`
  (`let-task`, `let-row="row"`), `ganttLinksItem` (`let-linkId`). A row's view has an injector of its
  own that gives the parts inside it their row (`GANTT_ROW`), so `[ganttRow]` takes no input, as
  React's `Gantt.Row`. `[ganttRowsItemOf]="model"` types `let-task` by the model's registry (React's
  `<Gantt.Rows<Types>>`). The views are checked whenever the template they are in is, so app
  state a row reads is never stale: a check of the template that holds the chart checks the
  window's views, reads no slice and writes nothing. Angular itself does it (a view made from an
  app's template is a transplanted view, checked with its declaration); the directives' own
  `ngDoCheck` → `markForCheck` (Calendar's) was the same work again and is gone (Epic #34).
- **Structural parts**: `*ganttBar` (a task without dates has no bar), `*ganttBaseline` and the
  previews (`*ganttDragPreview`, `*ganttLinkPreview`, `*ganttDropIndicator`), each with its state as
  the template's `$implicit`. Each is a root view of its own too: an embedded view shares its
  component's signal consumer, so a bar's view in the row's (or a preview's in the app's) would check
  the row (or the whole app and every row) on every drag frame. The previews' nodes are placed in
  their layer (React's portal, Vue's `Teleport`). `*ganttLink` is structural too since Epic #34
  (nothing while the link has no path, as React's and Vue's `Link`), its view made in place in the
  link's view of `ganttLinksItem`.
- **The engine is a computed of the model** (it is pure), attached and subscribed once the root is
  rendered in a browser (`afterNextRender`): a server render subscribes to nothing. Another model
  makes another engine, which starts at the replaced one's scroll offsets (nothing is remounted).
  One `version` signal per root, a `computed` per slice kept while equal (`sameValue`), and the
  render in a microtask (`renderSoon`, one `ApplicationRef.tick()` per root and task, its errors to
  the app's `ErrorHandler`): a drop or a key is on screen before the next task.
- **The controlled root prop is `[(selected)]`**, a directive of `/selection`
  (`GanttSelectionRootDirective`, selector `[ganttRoot][selected], [ganttRoot][selectedChange]`):
  it compiles only where the app imports the selection entry, and warns once without `selection()`
  in the model. The engine's events are the root's outputs (`taskClick`, `linkClick`, `announce`).
  Feature parts are named exports of their entries, as React's.
- **Injection functions**: `injectGantt<T, F>()` (`model` and `engine` signals),
  `injectGanttValue(read)`, `createGanttRef` / `injectGanttRef` (`current`, a signal's value), and
  the part ones (`injectRow`, `injectCell`, `injectBar`, `injectLink`, `injectScaleCell`) giving the
  enclosing part's state, as Calendar's: the directives are the parts.
- **A scale row's list header cells** are the `[ganttScaleRow]` element's own content before its
  `ganttScaleRowItem` (React's `render`); a list cell's column is `[ganttCell]="1"` (a bare
  `ganttCell` is the first), and its default `inset-inline-start: 0` is written once, when the app's
  element has none.
- **examples/angular** is Calendar's Angular app shape: the zoneless embed and overlay promotion are
  Calendar's Angular files, the kit is Calendar's Angular kit (dialog, field, segmented control,
  clickable) plus a new switch and tooltip, all wearing the classes vendored into examples/react
  (`tests/vendored.test.ts`); the examples are standalone components with React's ids, markup,
  names and Vue's `styles.ts`. Angular is a complete framework of the shared e2e suite
  (`COMPLETE_FRAMEWORKS`), its CI job `E2E (examples angular)` (the matrix reads the apps).
- **The docs show Angular** in `<Framework name="angular">` blocks beside React's and Vue's on every
  page with framework code; `site/project.json` ships `["react", "vue", "angular"]`.

### Decisions taken during implementation (Epic #34)

- **The list's width is measured on its own.** The engine's one `ResizeObserver` watches the root
  and one rendered row's list cells and timeline cell (a resizer, a display mode); it picks another
  row once that one has left the DOM or its cells changed (a column added; a change of `columns`
  also measures in the next frame), with no layout read. One full measure a frame:
  notifications after the first in a frame are measured once in the next. No drag frame reads
  layout (`tests/engine/measure.test.ts`).
- **Overlay promotion needed no change.** The examples' module is Calendar's current one and
  follows contract §5.4: under `promote=mute` the held dialog is let go in place and its closing
  sends `overlay` closed. `examples/shared/e2e/overlay-promotion.spec.ts` now proves both modes in
  the three frameworks.
- **`affects` is a function of the core, not a member of `engine.adapter`.** The adapters share
  one change log (`createViewLog`), so the engine's surface stays exact. The scopes split `row`
  (the focus: a row's and its cells' records) from `bar` (a preview): a drag frame never reads a
  row's record again.
- **Angular: a host check still checks the window's views.** A view made from an app's template
  is a transplanted view: Angular checks it whenever its declaration is checked
  (`markTransplantedViewsForRefresh`, and `ViewRef.attachToAppRef` registers it the same way), and
  no public API opts out short of detaching the views, which would leave an app component inside
  a row stale (its own signals reach only an attached tree). So the Issue's "no window view's
  bindings run" was not taken: the never-stale rule wins. What was taken: the directives'
  redundant `markForCheck`, and a host check reads no slice and writes nothing (tested). Tried
  again by Epic #39, with the same result (below).
- **Angular pools root views, not views.** A collection keeps up to 64 root views of the entities
  that left (with their context and, for a row, its injector) and an application keeps up to 256
  bare ones for the parts' views; each entity's view is made anew from the template in a reused
  root, so no DOM or directive state of one entity reaches another.
- **`*ganttLink` is structural**, its view in place (not a root view of its own: the link's view
  of `ganttLinksItem` already is one), its state the template's `let link`; `[ganttLink]` and its
  `exportAs` are gone (the package is unpublished; a changeset says so).
- **The docs' code is compiled** in `pnpm test` (no new CI job): 111 blocks, 32 fragments opted
  out with `{/* nocheck */}` before their fence (Epic #39 compiles them in a host; the export
  contract allows only a language and a title in the fence, and `www` renders MDX comments as
  nothing). Pages that import `./plan` use the docs' plan (`getting-started/first-gantt.mdx`),
  `./features` a `zoom()` list. The check found real drift, fixed: Vue pages passed `:features`
  to the untyped `Gantt.Root` (typed `readonly []`): they use `typedGantt<AnyTypes, typeof
  features>()` (since Epic #39 the plain root infers them); a middleware on a typed model is
  `Middleware<Types>`; blocks used `plan` or `model` without importing them.
- **The reports** (production builds, Chromium, the CPU throttled 4×, median of 3; before → after
  the Epic): the drag frame's p95 stays 16.7–16.8 ms in all three, its drop painted 24 → 15 ms
  (React), 17 → 15 (Vue), 22 → 16 (Angular); the 10k scroll's longest task 0 → 0 ms (React), 59 →
  0 (Vue), 125 → 57 (Angular), its frame p95 50 → 33, 67 → 33, 117 → 67 ms; `pnpm bench`'s core
  drag frame 1.52 → 0.80 ms. Reports, not gates.
- **The Vue (and Angular) manifest's `registry` stays empty.** Contract §5.3 lists the registry
  items an example uses, which the setup command installs from the registry (§7); Fragiola UI's
  registry ships React components, and the Vue and Angular kits are ports over Reka UI and
  standalone directives, not registry items: listing them would install React components.

### Decisions taken during implementation (Epic #39)

- **Vue's `Gantt.Root` is generic.** Its type is `GanttRoot`, a generic function type
  `<T, const F>(props: RootProps<T, F> & RootListeners<F> & …) => VNode & { __ctx?: … }`, the
  shape `vue-tsc` gives a `<script setup generic>` component and reads a generic component's slots
  from: `T` and `F` are inferred from `model`, `features` or `gantt-ref`, as React's `Root<T, F>`
  infers them from its props, so `v-model:selected` compiles with `selection()` and no
  `typedGantt`. The listeners are props (`RootListeners<F>`), so `@update:selected` without
  `selection()` is a type error. `typedGantt<T, F>()` is unchanged: a template still needs it to
  type the other parts by the registry (`Gantt.Rows`' tasks); the docs that used it only to pass
  features use the plain root. `tests/types/root.vue` holds the type fixtures. A render
  function's `h(Gantt.Root, …)` (and `mount(Gantt.Root)`) no longer infers anything: `h` sees a
  generic component's constraints, as React's `createElement(Gantt.Root)` does; it takes
  `typedGantt<T, F>().Root` (pinned in the fixtures).
- **Angular's 10k scroll has no long task** (the perf spec, production build, Chromium, the CPU
  throttled 4×, median of 3; three spec runs each, before → after: the longest task 58, 58, 66 →
  0, 0, 0 ms, the frame p95 50–67 → 33–50 ms). Profiled: the scripting of a step was about twice
  React's, spread over the framework's view creation, the signal graph and the parts' effects.
  What was cut: a part keeps its attributes and its structural style with **one effect** whose
  writers touch only what changed since their last write (no attribute or style read for an
  unchanged value, the CSS names cached); a structural part's view binds its element with an
  effect created on the directive's injector with `manualCleanup` and destroyed with the view, so
  **a scroll step creates no injector**; and each change sets, besides `version`, a **signal per
  part scope** only when the core's `affects` says it can change that scope (a commit: every
  scope), so a scroll no longer notifies the window's row, bar and link parts at all. The
  examples' large project writes its classes with `[attr.class]`: `[class]` adds a class string's
  classes one by one, the largest single cost of the step (no part sets a class, so nothing is
  merged). Library alone: 0, 55, 54 ms; with the example's change: 0, 0, 0. Recycling the
  leaving entities' views for the entering ones (the CDK virtual scroll's way) was tried and
  dropped: a recycled row keeps its cells in the DOM, so the list's watched row never leaves and
  its cells' new widths make the engine measure every step (the longest task rose to 140–270 ms),
  and an app component inside a row would keep another task's state.
  `packages/angular/tests/pool.test.ts` bounds a warm step's work: the views made are at most four
  per entering row (its row, bar, link item and link) and no injector is created.
- **Angular's pooled root views go with the last chart.** An application keeps up to 256 free
  root views for the parts' views; they are destroyed when its last `SlotViews` (its last chart)
  is, and none is kept while no chart is alive (tested: a destroyed chart leaves no root view; a
  second chart keeps them while it lives).
- **Angular's host check: the current design stays.** Tried again: declaring the window's views
  in the adapter's own component cannot keep the app's template as their template. A view made
  from a `TemplateRef` has the app's view as its declaration, whatever container it is inserted
  in: inserted elsewhere, Angular 22.2.6 tracks it as moved and marks it for refresh when the
  declaration is refreshed (`markTransplantedViewsForRefresh`); inserted in its declaration's
  container, it is an embedded view of the app's component, refreshed with it. Only detaching
  skips both, and a detached view misses the app's state (its signals mark only an attached
  tree), so the never-stale rule wins; a host check reads no slice and writes nothing (tested).
- **The docs' fragments compile in a generated host** (the Epic's alternative to a page-level
  setup block): the API pages' fragments all continue the same context (a row's `task`, a scale
  row's `index`, a link's `linkId`, the children functions), so one table per framework
  (`CONTEXT` in `scripts/check-doc-snippets.ts`) declares the names a fragment uses and does not
  declare itself, with no hidden block per page; the Angular templates' members include the
  names the pages' prose gives the app's component (`label`, `indent`, `owner`). Every Angular
  `html` block is the template of a generated standalone component (`templateUrl`, so an error
  names the page's line). 31 fragments and 22 templates compile now (no drift found); one block
  stays opted out with its reason (a Playwright test: Playwright is not installed where the docs
  are compiled), down from 32.

### Decisions taken during implementation (Epic #46)

A review of `0.1.0` (`packages/core/tests/review-fixes.test.ts`, "review regressions (0.1.0)"):

- **The focus follows its row.** After a commit, a focus whose task has no row moves to the
  nearest ancestor that has one (hidden by a collapse), or is dropped (removed: `get("focus")` is
  `undefined` and the first row's first cell is the tab stop again). One row-index lookup per
  commit, in the engine's `onCommit`; the DOM focus is not moved (the change came from outside).
- **A Shift range re-anchors** on the clicked or newly focused row when the anchor has no row.
- **A span with no working time keeps its calendar length** in `TimeOps.moveEnd` (`task.move`, the
  scheduling's push, a drag's drop): `end > start` after every `ok`.
- **`scroll-to` needs a `taskId` or a `date`**: `check` answers `invalid_payload` for neither.
- **Ids generated at load are taken as they are made**, as `task.add` does.
- **A command that changes nothing keeps the state**: `zoom.set` (and a step at a bound) and
  `selection.set` leave their slice alone when the new one is equal, so `finish()` returns the
  same state. The model still delivers the command's event (`before === after`): every listener
  hears every command; the adapters' selection listeners compare the slice, so they stay quiet.
- **The dependency-cycle walk** of `validateGantt` reads a predecessor map built once.

## Code quality

- **Reuse first**; logic needed twice becomes one function.
- **The core grows only for the chart's own job**: text, editors, menus and persistence are the
  app's.
- **Write the small version**: no defensive branch the types exclude, no wrapper with one caller,
  no duplicate code path for one behaviour. Every byte of the main entry counts (a habit, no budget).
- **Hot paths allocate nothing they do not need**: a drag frame, a scroll frame, the layout of
  unchanged rows (identity of unchanged parts).

## The primitive contract

`../guidelines/components/primitives.md`, enforced by `packages/react/tests/contract.test.tsx` for
every part: one `Gantt` namespace; `render` (an element, or a function of the props and the state),
never `asChild`; `ref` a plain prop, merged with the primitive's; the consumer's props forwarded,
its handlers after the primitive's; `className` and `style` a value or a function of the state;
structural style only (position, inset, size, `display: flex`, `overflow`, `pointer-events`,
`z-index` for the sticky layers), which wins over the consumer's; state only through `data-*` and
ARIA, from the core's attribute records; `data-gantt-part` on every element; no text and no names.

### React (Epic #10)

| part | element | where | what it takes |
| --- | --- | --- | --- |
| `Gantt.Root` | `div`, the treegrid and the one scroller | | `model` or `defaultDocument` + `features`, `columns`, engine options, `ganttRef`, `onTaskClick`, `onLinkClick`, `onAnnounce`; `selected` / `onSelectedChange` with `selection()` only |
| `Gantt.Scale` | `div`, `rowgroup`, sticky at the block start | Root | a children function per scale row |
| `Gantt.ScaleRow` | `div`, `row` | Scale | `index`; a children function per visible cell (the list's header cells through `render`) |
| `Gantt.ScaleCell` | `div`, `columnheader` | ScaleRow | `cell` |
| `Gantt.Rows` | `div`, `rowgroup`, as tall as every row | Root | a children function `(task, row)` per visible row |
| `Gantt.Row` | `div`, `row`, at its index | Rows | |
| `Gantt.Cell` | `div`, `gridcell`, sticky at the inline start | Row | `column` (0 the first) |
| `Gantt.Toggle` | `span`, hidden from AT | Cell | |
| `Gantt.TimelineCell` | `div`, `gridcell`, as wide as the axis | Row | |
| `Gantt.Bar` | `div`, at its inset and inline size | TimelineCell | |
| `Gantt.Progress` | `div`, its inline size the progress | Bar | |
| `Gantt.Links` | `svg`, hidden from AT, over the rows | Root | a children function per visible link id |
| `Gantt.Link` | `path` | Links | `linkId` |
| `ResizeHandle`, `ProgressHandle`, `DragPreview` | `div` | Bar; anywhere in Root (a portal into the rows) | `/drag`; `edge` |
| `LinkHandle`, `LinkPreview` | `div`; `path` | Bar; anywhere in Root (a portal into the links) | `/linking`; `end` |
| `DropIndicator` | `div` | anywhere in Root (a portal into the rows) | `/reorder` |
| `Baseline` | `div` | TimelineCell | `/baselines` |

Hooks: `useGantt<T, F>()` (the root's model and engine), `useGanttValue(read)` (a slice, kept while
equal), `createGanttRef` / `useGanttRef`, and the part hooks `useRow`, `useCell`, `useBar`,
`useLink`, `useScaleCell` (`{ state, part }`). The feature entries `/selection`, `/zoom`,
`/working-time`, `/scheduling` and `/critical-path` re-export the core's feature: the adapter adds no
part of its own there.

**How the hot paths are kept.** One store per root bumps a version on every commit and every
engine change; each part reads its own slice (`useSyncExternalStore`), kept while equal (arrays and
records compared entry by entry; the core keeps unchanged records the same object), so it re-renders
only when its slice changed. `Gantt.Rows` renders a memoised slot per visible row, which subscribes
to its own task: a `task.update` re-renders that row alone. Collections call the app's children
function through `MemoCall` (the identity contract): a stable function (`useCallback`, a module
function) keeps the unchanged rows, cells and links memoised. During a drag the dragged bar, its
ancestors' bars and its links follow the engine's preview; the model is changed once, by the drop.
The engine's own writes (the links layer's RTL `transform`, `touch-action`) are never reconciled:
React never sets them.

### Vue (Epic #13)

The same parts as React's (`Gantt.Root`, …, the features' parts from their entries), each a
component: `as="tag"` or the `#render="{ props, state, children }"` slot instead of `render`;
`class` and `style` plain values merged under the structural style; a template ref is the part's
component (`$el` its element); listeners after the primitive's. The collections' slots: `Gantt.Scale`
`v-slot="{ unit, index }"`, `Gantt.ScaleRow` `v-slot="{ cell }"` and `#start`, `Gantt.Rows`
`v-slot="{ task, row }"`, `Gantt.Links` `v-slot="{ linkId }"`. The root: `model` or
`default-document` + `features`, `columns`, the engine options, `gantt-ref`, `@task-click`,
`@link-click`, `@announce`; `v-model:selected` / `@selected-change` with `selection()`.

Composables: `useGantt<T, F>()`, `useGanttValue(read)` (a `ComputedRef`), `createGanttRef` /
`useGanttRef` (`.value`), and the part composables `useRow`, `useCell(column?)`, `useBar`,
`useLink(linkId)`, `useScaleCell(cell)` (getters for their arguments) returning `{ state, props }`
computeds. `packages/vue/tests/contract.test.ts` checks every part.

### Angular (Epic #16)

The same parts as React's, each a directive on the app's own element (the element is React's
`render`: its tag, classes, attributes and `style` are the app's), from `GANTT` or its feature's
entry; state is the `state()` signal through `exportAs` (`#row="ganttRow"`, `row.state()`), or the
template's `let-` for a structural part; listeners are the app's own bindings.

| part | directive | context |
| --- | --- | --- |
| `Gantt.Root` | `[ganttRoot]="model"` (or `ganttRoot [defaultDocument] [features]`), `columns`, the engine options, `[ganttRef]`, `(taskClick)`, `(linkClick)`, `(announce)`; `[(selected)]` with `GanttSelectionRootDirective` (`/selection`) | |
| `Gantt.Scale` | `[ganttScale]`, with `<ng-template ganttScaleItem let-index="index">` | `$implicit`/`unit`, `index` |
| `Gantt.ScaleRow` | `[ganttScaleRow]="index"`, the list's header cells first, then `<ng-template ganttScaleRowItem let-cell>` | `$implicit`/`cell` |
| `Gantt.ScaleCell` | `[ganttScaleCell]="cell"` | |
| `Gantt.Rows` | `[ganttRows]`, with `<ng-template ganttRowsItem [ganttRowsItemOf]="model" let-task>` | `$implicit`/`task`, `row`, `index` |
| `Gantt.Row`, `Gantt.Cell`, `Gantt.Toggle`, `Gantt.TimelineCell` | `[ganttRow]`, `[ganttCell]` (`[ganttCell]="1"`), `[ganttToggle]`, `[ganttTimelineCell]` | |
| `Gantt.Bar`, `Gantt.Progress` | `*ganttBar="let bar"`, `[ganttProgress]` | `$implicit`: the bar's state |
| `Gantt.Links`, `Gantt.Link` | `<svg ganttLinks>` (its `<defs>` inside), `<ng-template ganttLinksItem let-linkId>`, `<svg:path *ganttLink="linkId; let link">` | `$implicit`/`linkId`; `$implicit`: the link's state |
| `ResizeHandle`, `ProgressHandle`, `DragPreview` | `[ganttResizeHandle]="'end'"`, `[ganttProgressHandle]`, `*ganttDragPreview="let preview"` (`/drag`) | `$implicit`: `{ preview }` |
| `LinkHandle`, `LinkPreview` | `[ganttLinkHandle]="'finish'"`, `<svg:path *ganttLinkPreview>` (`/linking`) | `$implicit`: `{ preview }` |
| `DropIndicator` | `*ganttDropIndicator` (`/reorder`) | `$implicit`: `{ indicator }` |
| `Baseline` | `*ganttBaseline="let baseline"` (`/baselines`) | `$implicit`: its geometry |

Injection functions: `injectGantt<T, F>()`, `injectGanttValue(read)`, `createGanttRef` /
`injectGanttRef` (`.current`), `injectRow`, `injectCell`, `injectBar`, `injectLink`,
`injectScaleCell` (the enclosing part's state). `packages/angular/tests/contract.test.ts` checks
every part; `tests/index.test.ts` the surface (a directive per React primitive, an entry reaching
another only through its public API).
