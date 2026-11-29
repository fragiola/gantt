---
"@fragiola/gantt-angular": minor
---

`@fragiola/gantt-angular`: the Angular adapter, standalone and zoneless. One attribute directive
per part on your own elements (`[ganttRoot]`, `[ganttScale]`, `[ganttScaleRow]`,
`[ganttScaleCell]`, `[ganttRows]`, `[ganttRow]`, `[ganttCell]`, `[ganttToggle]`,
`[ganttTimelineCell]`, `*ganttBar`, `[ganttProgress]`, `[ganttLinks]`, `[ganttLink]`), listed in
`GANTT`; the collections as templates (`ganttScaleItem`, `ganttScaleRowItem`, `ganttRowsItem`,
`ganttLinksItem`); each part's `state()` through `exportAs`; `[(selected)]` with `selection()`; the
`(taskClick)`, `(linkClick)` and `(announce)` outputs; the injection functions (`injectGantt`,
`injectGanttValue`, `createGanttRef`, `injectGanttRef`, `injectRow`, `injectCell`, `injectBar`,
`injectLink`, `injectScaleCell`); every feature as a secondary entry with its directives
(`/drag`, `/linking`, `/reorder`, `/baselines`, `/selection`); and the whole core re-exported.
