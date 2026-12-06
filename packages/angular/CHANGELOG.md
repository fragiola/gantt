# @fragiola/gantt-angular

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
- Updated dependencies [[`bb89855`](https://github.com/fragiola/gantt/commit/bb89855f0bb281093d8fa1dfddf55f4353b873d5)]:
  - @fragiola/gantt@0.1.1

## 0.1.0

### Minor Changes

- [#40](https://github.com/fragiola/gantt/pull/40) [`dc2d8e9`](https://github.com/fragiola/gantt/commit/dc2d8e9e237d026e23b5f09291c4c80bb743f014) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A scroll step makes less: each part keeps its attributes and its structural style with one effect
  that writes only what changed (no attribute or style read for an unchanged value), and a structural
  part's view (`*ganttBar`, `*ganttLink`, `*ganttBaseline`, the previews) makes no injector of its own,
  and a change notifies only the parts of the scopes it can affect (a scroll no longer reaches a
  row's, a bar's or a link's parts).
  The free root views an application keeps for the parts' views are destroyed with its last chart,
  not only with its environment injector.

- [#35](https://github.com/fragiola/gantt/pull/35) [`6085c09`](https://github.com/fragiola/gantt/commit/6085c09cdb8dcbcdcacda5b00176223ad0d3d1f8) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `*ganttLink` is structural (`<svg:path *ganttLink="linkId; let link">`): nothing while the link has
  no path, as React's and Vue's `Link`, and its state is the template's `let link` (it replaces
  `[ganttLink]` and its `exportAs`). The collections pool the root views of the entities leaving the
  window for the ones entering it, slices are read again only when a change can affect them, and
  the directives no longer mark their views on every check of the template (Angular checks them).

- [#26](https://github.com/fragiola/gantt/pull/26) [`2186f93`](https://github.com/fragiola/gantt/commit/2186f93005739e56091bb7872e6df3ab7d0dfb6a) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/gantt-angular`: the Angular adapter, standalone and zoneless. One attribute directive
  per part on your own elements (`[ganttRoot]`, `[ganttScale]`, `[ganttScaleRow]`,
  `[ganttScaleCell]`, `[ganttRows]`, `[ganttRow]`, `[ganttCell]`, `[ganttToggle]`,
  `[ganttTimelineCell]`, `*ganttBar`, `[ganttProgress]`, `[ganttLinks]`, `[ganttLink]`), listed in
  `GANTT`; the collections as templates (`ganttScaleItem`, `ganttScaleRowItem`, `ganttRowsItem`,
  `ganttLinksItem`); each part's `state()` through `exportAs`; `[(selected)]` with `selection()`; the
  `(taskClick)`, `(linkClick)` and `(announce)` outputs; the injection functions (`injectGantt`,
  `injectGanttValue`, `createGanttRef`, `injectGanttRef`, `injectRow`, `injectCell`, `injectBar`,
  `injectLink`, `injectScaleCell`); every feature as a secondary entry with its directives
  (`/drag`, `/linking`, `/reorder`, `/baselines`, `/selection`); and the whole core re-exported.

### Patch Changes

- [#41](https://github.com/fragiola/gantt/pull/41) [`a0a1430`](https://github.com/fragiola/gantt/commit/a0a143018de9c5d67eb3eefb3a476ebaaaff1898) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A README for the core on npm, and the adapters' READMEs link to the core's npm page.
- Updated dependencies [[`239aa34`](https://github.com/fragiola/gantt/commit/239aa340ffc12cca341adf0054b42ccc72f6a455), [`60935d4`](https://github.com/fragiola/gantt/commit/60935d4b78fa653efb0da995e8be599eca12af09), [`f8f62d9`](https://github.com/fragiola/gantt/commit/f8f62d911f2274644ed4071b17c9bc7d80706cef), [`a0a1430`](https://github.com/fragiola/gantt/commit/a0a143018de9c5d67eb3eefb3a476ebaaaff1898)]:
  - @fragiola/gantt@0.1.0
