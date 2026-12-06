---
"@fragiola/gantt": patch
"@fragiola/gantt-react": patch
"@fragiola/gantt-vue": patch
"@fragiola/gantt-angular": patch
---

Fixes from a review of 0.1.0, all in the core:

- The task list keeps its tab stop when the focused task is removed or hidden by a collapse: the focus moves to the nearest visible ancestor, or is dropped (`get("focus")` answers `undefined`) and the first row's first cell is the tab stop again.
- Shift+click and Shift+arrows select the target row, and anchor on it, when the anchor's row is gone, instead of clearing the selection.
- With `workingTime()`, a task with no working time (a weekend-only task) keeps its calendar length when it is moved, pushed by the scheduling or dropped by a drag, instead of ending at or before its start.
- The engine's `scroll-to` with neither a `taskId` nor a `date` answers `invalid_payload` instead of throwing.
- Tasks and links loaded without an id get distinct ids even when `createId` repeats.
- `zoom.set`, a zoom step at a bound and `selection.set` keep the state when they change nothing, so nothing re-renders; `onSelectedChange` (Vue: `update:selected`, Angular: `selectedChange`) no longer fires for a selection that did not change.
- `validateGantt` reports a long dependency cycle in linear time.
