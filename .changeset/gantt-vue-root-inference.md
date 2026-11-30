---
"@fragiola/gantt-vue": minor
---

`Gantt.Root` infers the registry and the features from its `model`, `features` or `gantt-ref`
(React's `Root` does it from its props): `<Gantt.Root :features="features" v-model:selected="ids">`
compiles with `selection()` and no `typedGantt`. The root's type is `GanttRoot`; its listener props
are `RootListeners<F>`. `typedGantt<T, F>()` is unchanged.
