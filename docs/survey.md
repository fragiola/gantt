# Survey of the behaviour reference

## What was studied

- **Reference:** SVAR React Gantt 2.8.3, the read-only checkout in `references/react-gantt`.
- **Licence:** the community edition is MIT since 2.4.3 (GPLv3 before). Its store, `@svar-ui/gantt-store`, is closed and not in the checkout, so most of the model behaviour is known only from the changelog, the demos and what the UI layer does with it.
- **Sources read:** the readme, the changelog (`whatsnew.md`, which lists many fixed bugs), the UI sources, the type declarations and the demo list.
- **PRO features** (auto-scheduling, critical path, calendars, baselines, resources and others) are commercial. They were not studied beyond their public description in the readme and changelog.

**Ground rule.** The reference is studied for behaviour only. Nothing is copied from it: no code, types, tests, CSS, docs text or API shapes, and no adapted or translated snippets. This page describes behaviour in our own words. Every edge case below is reproduced by a test of our own, written against Fragiola's model and API (Epic #6, D1–D27).

## Feature map

"Free" and "PRO" refer to the reference. "Lands in" is where the behaviour lives in Fragiola Gantt:

- **core:** `@fragiola/gantt` main entry;
- **a factory:** an opt-in feature on its subpath (D2);
- **later:** not in v1;
- **app:** app policy, never in the packages, shown later as copyable example code.

| Feature | Reference | Lands in |
| --- | --- | --- |
| Task tree (parents, children, expand/collapse) | free | core |
| Summary tasks with dates derived from children | free | core (roll-up, D9) |
| Summary automation (auto progress, auto convert parent to summary) | PRO | app (derived values the app can compute) |
| Milestones | free | core |
| Custom task types | free | core (`kind` + `data`, D3) |
| Links of four types (FS, SS, FF, SF) | free (drawing) | core (document, paths) |
| Link lag | PRO (with scheduling) | `scheduling()` |
| Multi-row time scale, custom units and steps | free | core (D10) |
| Hour and minute units | free | core (hour unit, timed values, D4) |
| Locale-based scale labels | free | core (`Intl` parts, D4) |
| Holiday and weekend highlighting | free | `workingTime()` (`nonWorking` cells) |
| Zoom with Ctrl+wheel and levels | free | `zoom()` |
| Drag to move, resize either end, drag progress | free | `drag()` |
| Linking by dragging between bar ends | free | `linking()` |
| Removing a link from the chart (delete button) | free | app (`link.remove` is core) |
| Row reorder, indent and outdent | free | `reorder()` |
| Selection (single and multiple) | free | `selection()` / `/selection` |
| Hotkeys and keyboard navigation | free | core (treegrid keys, D12) plus each feature's keys |
| Readonly mode and per-action prevention | free | core (`settings.readonly`, task flags, D8) |
| Working-time calendar | PRO | `workingTime()` |
| Per-task and per-resource calendars | PRO | later |
| Auto-scheduling (four link types, lag) | PRO | `scheduling()` |
| Manually scheduled tasks | PRO | `scheduling()` (`manual`) |
| Inactive tasks | PRO | later |
| Constraints (six types) and deadlines | PRO | later (only `manual` in v1) |
| Scheduling conflict reporting | PRO | later (cycles cannot exist, D3) |
| Critical path | PRO | `criticalPath()` (requires `scheduling`) |
| Slack (float) | PRO | `criticalPath()` (`task-slack-by`, no drawing) |
| Baselines | PRO (was free in 1.0) | `baselines()` |
| Unscheduled tasks | PRO | later |
| Virtualization of rows and time | free | core (D11) |
| Grid columns, inline cell editors, header menu | free | app (the list cells are primitives; editors are the app's) |
| Task editor (sidebar or modal) and validation | free | app |
| Toolbar | free | app |
| Context menu | free | app |
| Tooltips for bars and links | free | app |
| List/chart resizer and display modes | free | app (D12) |
| Fullscreen | free | app |
| Themes (light, dark, material) | free | app |
| Translations | free | app |
| Undo/redo | PRO | app |
| Persistence (REST provider, batching, multi-user) | free | app |
| Drag tasks in from outside components | free | later |
| Sorting of the list | free | later |
| Filtering (API, header filters, query) | free | later |
| Lazy loading of children | free | later |
| Grouping by field or resource | PRO | later |
| Rollups | PRO | later |
| Links to or from summary tasks | free | later |
| Split tasks (segments) | PRO | later |
| Resources, assignments, load chart, histogram | PRO | later |
| WBS codes | PRO | later (app can derive from `get("rows")`) |
| Variable row heights | not offered | later |
| Progress line and S-curve | PRO | later |
| Vertical markers | PRO | later |
| Secondary grid panel, placeholder row | PRO | later / app |
| Export to PNG, PDF, XLSX; MS Project import/export | PRO | later |

## Upstream edge cases

Each entry: what the reference did (from its changelog or its UI sources), then what our tests check. Ids are stable: never renumber, only append.

### Ids, documents and commands

- **E1.** Reorder, open and close failed when ids were integers written as strings. **Fragiola:** ids are strings and a number is a validation issue (D3); tests reorder and expand tasks with ids like `"1"`, `"10"`, `"2"` and check nothing is coerced.
- **E2.** Ordering of numeric-looking string ids drifted towards numeric order. **Fragiola:** sibling order is array order only (D3); a reorder with ids `"2"`, `"10"`, `"1"` keeps the requested order (D22).
- **E3.** A task update dropped fields that the update did not mention. **Fragiola:** `task.update` is a partial merge that keeps every other field, including `data` and unknown fields (D7).
- **E4.** Two quick partial updates to one task lost the earlier one (provider debounce). **Fragiola:** a `batch` of two `task.update` on the same task keeps both changes.
- **E5.** Deleting a branch removed only the links of its top task. **Fragiola:** `task.remove` removes the branch and every link touching any removed task (D7).
- **E6.** Deleting branches with subtasks threw errors. **Fragiola:** removing a three-level branch is one step with no error, and `get("rows")` no longer lists any of it.
- **E7.** State was stale after replacing data or changing props. **Fragiola:** loading a new document rebuilds every derived value (rows, roll-up, link index, range).
- **E8.** Links were not redrawn after the data was replaced. **Fragiola:** after a replace, `get("link-path-by")` reflects the new bars; memoised paths are never reused across documents.
- **E9.** A newly added task rendered wrongly after its first update. **Fragiola:** `task.add` then `task.update` gives a new bar object for that task and keeps the identity of every other bar (D10).
- **E10.** The JSON round trip was unstable (undo left fields an edit had added). **Fragiola:** `get("gantt-json")` of a loaded document equals the input, and an update reverted by a second update gives the original JSON.

### Summaries and the tree

- **E11.** Summary tasks were saved in the middle of a drag. **Fragiola:** the model is not changed during a gesture; the summary commits once, on drop (D9, D14).
- **E12.** A summary's size was sometimes wrong while dragging a child. **Fragiola:** the previewed ancestor spans in `engine.get("drag-preview")` equal the roll-up after the drop.
- **E13.** Dragging a summary did not move all of its subtree's parts, and undo did not restore the subtasks. **Fragiola:** moving a summary moves its whole subtree by the same delta in one command (D8).
- **E14.** A summary's dates were stale after children were loaded into it. **Fragiola:** adding a child updates its ancestors' spans in the same step (D9).
- **E15.** An emptied summary stayed with a bar after its last child moved out. **Fragiola:** a summary with no dated descendant has no bar (D3); the test moves the last child out and checks `get("bar-by")`.
- **E16.** A new child's parent was not always opened. **Fragiola:** `expanded` changes only through `task.set-expanded`; adding under a collapsed summary leaves it collapsed and still updates its roll-up.
- **E17.** Bulk open and close of many branches was impossible. **Fragiola:** a `batch` of `task.set-expanded` is one step, and the rows are recomputed once.

### Scale, range and zoom

- **E18.** Cell widths became fractional when the scale start and end were set. **Fragiola:** cell widths are integers in every case (D10), including with `settings.range`.
- **E19.** The auto range ignored a milestone that was the last task. **Fragiola:** a last milestone counts with its own date, plus one unit of padding (D6).
- **E20.** With a small dataset, resizing the screen extended the scale to the left. **Fragiola:** the range depends on the tasks and settings only; a viewport resize never changes `get("range")`.
- **E21.** Zoom kept the wrong date in view; it was not anchored at the pointer. **Fragiola:** after `zoom.in` / `zoom.out` with an anchor, the time under the pointer stays under it (D17).
- **E22.** Zoom by laptop trackpad was too fast. **Fragiola:** wheel deltas are normalised by mode and coalesced once per frame with a capped rate (D17); a burst of small deltas gives a bounded step.
- **E23.** Moving between zoom levels misbehaved, and levels picked up custom scale units. **Fragiola:** crossing a `cellWidth` bound switches to the next configured level, and a level has only the scales it declares (D17).
- **E24.** An explicit `cellWidth` could not be set while default zoom was on. **Fragiola:** with `zoom()`, a `settings.cellWidth` given at load is honoured as the current level's width.
- **E25.** Zooming and scrolling long scales was slow and could crash; horizontal scroll triggered excess data requests. **Fragiola:** scale cells are produced only for the window (D10, D11), and the zoom step meets its 8 ms target at 10k tasks.

### Drag, resize and linking

- **E26.** A bar move started only after the pointer travelled 20 px; touch used a 300 ms press. **Fragiola:** a mouse drag starts after 4 px, and touch needs a 500 ms long press unless the bar is focused (D14).
- **E27.** Resizing from the start was limited to one cell. **Fragiola:** a start resize moves freely over many cells and snaps to `settings.snap` (D15).
- **E28.** Start date and duration came out wrong after a drag on some scales. **Fragiola:** the dropped date is the pointer's time snapped to `settings.snap`; tests cover month and quarter rows, where cells differ in width.
- **E29.** Progress dragging wrote the task on every pointer move. **Fragiola:** one `task.set-progress` on drop, none during the gesture (D14).
- **E30.** A move was blocked when the bar would cross the chart's edge. **Fragiola:** the engine autoscrolls near the edges (D14); a drop beyond a derived range is accepted and the range grows to include it (D6).
- **E31.** Mouse release was caught on the window and a missed release left the drag open. **Fragiola:** the engine uses pointer capture and ends the gesture on Escape, `pointercancel`, lost capture or a missed release (D14).
- **E32.** The link-delete control was sometimes placed in the wrong spot. **Fragiola:** link paths are logical points from bar geometry (D10, D13); the test checks paths in LTR and RTL after scroll and zoom.

### Permissions and keyboard

- **E33.** Readonly mode did not block the grid's inline editors. **Fragiola:** `readonly` refuses every editing command, and `model.can` / `check` answer the same (D8).
- **E34.** Hotkeys listened on the whole document, shared by every instance, skipping only inputs and textareas. **Fragiola:** keys are handled on the root only; two models on one page do not react to each other's keys, nor to typing in a `contenteditable`.
- **E35.** Focus on list header and body cells was lost or unstable. **Fragiola:** roving focus is engine state keyed by task id (D12); it survives data updates and the row leaving the window.

### Scroll and layout

- **E36.** The scroll position was lost when the content height changed, and rows jumped during vertical scroll. **Fragiola:** scroll offsets are engine state, re-applied after a height change and after data replacement (D11).
- **E37.** List and chart rows drifted after indent/outdent and when a vertical scrollbar appeared. **Fragiola:** one scroll owner and one row element per task (D12); the test indents, outdents and grows the content, and row offsets stay equal.

### Reorder

- **E38.** Reordering tasks that have children was broken. **Fragiola:** `task.reorder` moves the whole branch and keeps its children's order (D22).
- **E39.** Outdent did not work for third-level tasks. **Fragiola:** `task.outdent` works at depth 3 and deeper (D22).
- **E40.** "Move down" inserted tasks at wrong positions, and the last task was misplaced when there were few tasks. **Fragiola:** `task.reorder` inserts at the exact index, including the last index of a short list (D22).
- **E41.** Moving a task to another branch could not be cleanly reverted. **Fragiola:** a cross-branch reorder updates both parents' children and both ancestor roll-ups, and a reorder back restores the original JSON.

### Working time and scheduling

- **E42.** Non-working highlighting worked only with day and hour as the smallest unit. **Fragiola:** every scale row gets `nonWorking` (D18); a cell is non-working when all of it is non-working, tested on hour, day and week rows.
- **E43.** Scheduling looped forever (with cycles, and with summary progress automation). **Fragiola:** cycles are refused by `link.add` and are a validation issue (D3, D8), so every pass terminates (D19).
- **E44.** Projects with long task chains failed to load. **Fragiola:** `project.schedule` over 10k chained tasks is linear (visits = T + L) and within 50 ms (D19).
- **E45.** Setting a link lag broke task dates, and clearing it did not reschedule. **Fragiola:** `link.update` that sets or clears `lag` reschedules the successor closure in the same step.
- **E46.** Lag mixed calendar and working units. **Fragiola:** with `workingTime()`, lag is counted in working time only; without it, in calendar time only (D19).
- **E47.** One edit was recorded as several undo steps; the initial scheduling pass was in history; replay rescheduled again. **Fragiola:** a command and its scheduling are one event (D19), and `scheduleOnLoad` is part of load, not a command event.
- **E48.** Editing a task outside the link graph rescheduled the project from its start, and other edits moved unrelated tasks. **Fragiola:** only the changed tasks' successor closure is visited; an unlinked task's edit visits no other task (D19).
- **E49.** After auto-scheduling, the saved update carried the old dates. **Fragiola:** a command's change event reports the dates after scheduling.
- **E50.** Critical path crashed on tasks without dates. **Fragiola:** the critical path skips summaries without a bar and isolated tasks with no error (D20).

### Dates

- **E51.** End dates switched to inclusive display (the last day of the task). **Fragiola:** ends are exclusive in the document; inclusive display is an app recipe showing `end - 1 day` (D4).

## Left behind on purpose

- **PRO features:** studied only from their public description, never from code (there is none in the checkout).
- **The closed store:** its internals, data shapes and algorithms are unknown and not guessed at. Our model, commands, roll-up and scheduling are designed fresh.
- **Its API shapes:** action names, event payloads, prop names, task fields (`parent: 0`, `duration`, progress in percent, link type codes) and component structure. Fragiola has its own document (D3) and commands (D7).
- **Its UI components:** grid, editor, toolbar, context menu, tooltip, resizer, fullscreen. The behaviours we keep are primitives or app recipes.
- **Its CSS and themes:** no class names, variables, colours or layout rules. Fragiola uses part attributes (D24) and structural style only.
- **Its i18n strings and locale packages:** Fragiola renders no text; labels are `Intl` parts and the app's own words.
- **Its tests and docs text:** none are copied or translated.
