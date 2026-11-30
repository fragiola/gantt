---
"@fragiola/gantt-angular": minor
---

`*ganttLink` is structural (`<svg:path *ganttLink="linkId; let link">`): nothing while the link has
no path, as React's and Vue's `Link`, and its state is the template's `let link` (it replaces
`[ganttLink]` and its `exportAs`). The collections pool the root views of the entities leaving the
window for the ones entering it, slices are read again only when a change can affect them, and
the directives no longer mark their views on every check of the template (Angular checks them).
