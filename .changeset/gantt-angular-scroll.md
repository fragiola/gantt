---
"@fragiola/gantt-angular": minor
---

A scroll step makes less: each part keeps its attributes and its structural style with one effect
that writes only what changed (no attribute or style read for an unchanged value), and a structural
part's view (`*ganttBar`, `*ganttLink`, `*ganttBaseline`, the previews) makes no injector of its own,
and a change notifies only the parts of the scopes it can affect (a scroll no longer reaches a
row's, a bar's or a link's parts).
The free root views an application keeps for the parts' views are destroyed with its last chart,
not only with its environment injector.
