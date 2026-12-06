# @fragiola/gantt

## 0.1.1

### Patch Changes

- [#47](https://github.com/fragiola/gantt/pull/47) [`bb89855`](https://github.com/fragiola/gantt/commit/bb89855f0bb281093d8fa1dfddf55f4353b873d5) Thanks [@maurodesouza](https://github.com/maurodesouza)! - Fixes from a review of 0.1.0, all in the core:
  
  - The task list keeps its tab stop when the focused task is removed or hidden by a collapse: the focus moves to the nearest visible ancestor, or is dropped (`get("focus")` answers `undefined`) and the first row's first cell is the tab stop again.
  - Shift+click and Shift+arrows select the target row, and anchor on it, when the anchor's row is gone, instead of clearing the selection.
  - With `workingTime()`, a task with no working time (a weekend-only task) keeps its calendar length when it is moved, pushed by the scheduling or dropped by a drag, instead of ending at or before its start.
  - The engine's `scroll-to` with neither a `taskId` nor a `date` answers `invalid_payload` instead of throwing.
  - Tasks and links loaded without an id get distinct ids even when `createId` repeats.
  - `zoom.set`, a zoom step at a bound and `selection.set` keep the state when they change nothing, so nothing re-renders; `onSelectedChange` (Vue: `update:selected`, Angular: `selectedChange`) no longer fires for a selection that did not change.
  - `validateGantt` reports a long dependency cycle in linear time.

## 0.1.0

### Minor Changes

- [#35](https://github.com/fragiola/gantt/pull/35) [`60935d4`](https://github.com/fragiola/gantt/commit/60935d4b78fa653efb0da995e8be599eca12af09) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The engine re-measures the list's width on its own (a resizer, a display mode), one measure a
  frame. Its `"change"` events say what they touched (`view`: the window, the layout, the focus, a
  preview, and the tasks a focus or a preview touches), and `affects` and `createViewLog` let an
  adapter read a part's slice again only when a change can affect it.

- [#17](https://github.com/fragiola/gantt/pull/17) [`f8f62d9`](https://github.com/fragiola/gantt/commit/f8f62d911f2274644ed4071b17c9bc7d80706cef) Thanks [@maurodesouza](https://github.com/maurodesouza)! - The framework-free core of Fragiola Gantt: the v1 document and its JSON Schemas, the date engine and
  the time scale, the model and its commands with their edit rules, the summary roll-up, the layout and
  the virtual window, the attribute records, the feature registry with `selection()`, `drag()`,
  `linking()`, `zoom()`, `workingTime()`, `scheduling()`, `criticalPath()`, `baselines()` and
  `reorder()`, and the engine (viewport, treegrid keyboard, Pointer Events gestures).

### Patch Changes

- [#21](https://github.com/fragiola/gantt/pull/21) [`239aa34`](https://github.com/fragiola/gantt/commit/239aa340ffc12cca341adf0054b42ccc72f6a455) Thanks [@maurodesouza](https://github.com/maurodesouza)! - In a right-to-left page the treegrid's Left and Right follow the reading order; `zoom({ level })`
  keeps a cell width given at load when its level holds it; a part's read of the settings and of the
  engine's window is never a computation.

- [#41](https://github.com/fragiola/gantt/pull/41) [`a0a1430`](https://github.com/fragiola/gantt/commit/a0a143018de9c5d67eb3eefb3a476ebaaaff1898) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A README for the core on npm, and the adapters' READMEs link to the core's npm page.
