# @fragiola/gantt

The framework-free core of **Gantt**, a headless, accessible Gantt chart: the document of tasks and
dependencies, a typed model whose every change is a command, the time scale, the layout that
virtualizes rows and the time axis, the engine that binds a chart to the DOM, and the opt-in
features, each an entry point of its own (`/selection`, `/drag`, `/linking`, `/zoom`,
`/working-time`, `/scheduling`, `/critical-path`, `/baselines`, `/reorder`). Zero runtime
dependencies, no CSS.

An app installs its framework's package instead, which re-exports all of this:
[`@fragiola/gantt-react`](https://www.npmjs.com/package/@fragiola/gantt-react),
[`@fragiola/gantt-vue`](https://www.npmjs.com/package/@fragiola/gantt-vue) or
[`@fragiola/gantt-angular`](https://www.npmjs.com/package/@fragiola/gantt-angular).
Install the core alone for Node, tests or another framework:

```sh
pnpm add @fragiola/gantt
```

Documentation: **<https://fragiola.com/gantt>**. ESM only.

## Licence

MIT
