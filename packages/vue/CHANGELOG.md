# @fragiola/gantt-vue

## 0.1.0

### Minor Changes

- [#40](https://github.com/fragiola/gantt/pull/40) [`0c5b888`](https://github.com/fragiola/gantt/commit/0c5b8882ad2d4e1b0d56c7c157efc222542c853d) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `Gantt.Root` infers the registry and the features from its `model`, `features` or `gantt-ref`
  (React's `Root` does it from its props): `<Gantt.Root :features="features" v-model:selected="ids">`
  compiles with `selection()` and no `typedGantt`. The root's type is `GanttRoot`; its listener props
  are `RootListeners<F>`. `typedGantt<T, F>()` is unchanged.

- [#25](https://github.com/fragiola/gantt/pull/25) [`83f4661`](https://github.com/fragiola/gantt/commit/83f466130246557b6e31c9eed95d6c20238c0a85) Thanks [@maurodesouza](https://github.com/maurodesouza)! - `@fragiola/gantt-vue`: the Vue 3 adapter. The `Gantt.*` components (`Root`, `Scale`, `ScaleRow`,
  `ScaleCell`, `Rows`, `Row`, `Cell`, `Toggle`, `TimelineCell`, `Bar`, `Progress`, `Links`, `Link`)
  with scoped slots, `as` and the `#render` slot; `v-model:selected` with `selection()`; the
  `@task-click`, `@link-click` and `@announce` events; the composables (`useGantt`, `useGanttValue`,
  `useGanttRef`, `createGanttRef`, `useRow`, `useCell`, `useBar`, `useLink`, `useScaleCell`) and
  `typedGantt<T, F>()`; every feature entry mirrored, with its parts (`/drag`, `/linking`,
  `/reorder`, `/baselines`); and the whole core re-exported.

### Patch Changes

- [#35](https://github.com/fragiola/gantt/pull/35) [`60935d4`](https://github.com/fragiola/gantt/commit/60935d4b78fa653efb0da995e8be599eca12af09) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A slice's computed runs again only when a change can affect it: a drag frame reads the dragged
  bar, its links and the preview, and a scroll step the collections and the rows entering.

- [#41](https://github.com/fragiola/gantt/pull/41) [`a0a1430`](https://github.com/fragiola/gantt/commit/a0a143018de9c5d67eb3eefb3a476ebaaaff1898) Thanks [@maurodesouza](https://github.com/maurodesouza)! - A README for the core on npm, and the adapters' READMEs link to the core's npm page.
- Updated dependencies [[`239aa34`](https://github.com/fragiola/gantt/commit/239aa340ffc12cca341adf0054b42ccc72f6a455), [`60935d4`](https://github.com/fragiola/gantt/commit/60935d4b78fa653efb0da995e8be599eca12af09), [`f8f62d9`](https://github.com/fragiola/gantt/commit/f8f62d911f2274644ed4071b17c9bc7d80706cef), [`a0a1430`](https://github.com/fragiola/gantt/commit/a0a143018de9c5d67eb3eefb3a476ebaaaff1898)]:
  - @fragiola/gantt@0.1.0
