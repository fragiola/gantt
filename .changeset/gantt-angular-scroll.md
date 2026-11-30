---
"@fragiola/gantt-angular": minor
---

A scroll step makes less: each part keeps its attributes and its structural style with one effect
that writes only what changed (no attribute or style read for an unchanged value), and a structural
part's view (`*ganttBar`, `*ganttLink`, `*ganttBaseline`, the previews) makes no injector of its own.
The free root views an application keeps for the parts' views are destroyed with its last chart,
not only with its environment injector.
