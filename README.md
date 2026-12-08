https://github.com/user-attachments/assets/1ef5f81f-1d36-4634-a261-d81602ab4011

# Gantt

Headless, accessible Gantt chart for the web, part of the [Fragiola](https://fragiola.com) ecosystem.
A framework-free core (`@fragiola/gantt`) holds tasks, dependencies and the time scale behind the
Fragiola model API, and thin adapters (`@fragiola/gantt-react`, `-vue`, `-angular`) render it as
composable, unstyled primitives: a task tree, a timeline with bars, milestones and dependency links,
moving and resizing tasks by pointer and keyboard. Small and fast first: zero runtime
dependencies, opt-in features, virtualised rows and time axis.

## Packages

| package | what it is |
| --- | --- |
| `@fragiola/gantt` | the framework-free core: the document, the model and its commands, the time scale, the layout, the engine and the opt-in features (`/selection`, `/drag`, `/linking`, `/zoom`, `/working-time`, `/scheduling`, `/critical-path`, `/baselines`, `/reorder`) |
| `@fragiola/gantt-react` | the `Gantt.*` primitives and their hooks for React, one entry per feature with its parts, and the whole core re-exported |
| `@fragiola/gantt-vue` | the `Gantt.*` components and their composables for Vue 3, `typedGantt`, one entry per feature with its parts, and the whole core re-exported |
| `@fragiola/gantt-angular` | the Gantt directives (standalone, zoneless) and their injection functions for Angular, one secondary entry per feature with its directives, and the whole core re-exported |

Documentation, guides and live examples: **<https://fragiola.com/gantt>**. Releases go to npm
through Changesets and npm trusted publishing ([`docs/releasing.md`](docs/releasing.md)).

## Development

```sh
pnpm install
pnpm check && pnpm typecheck && pnpm test && pnpm build && pnpm size && pnpm bench
pnpm dev                                   # the playground: the examples, scenarios, fixtures
pnpm e2e                                   # every Playwright suite (after pnpm build)
pnpm site:export --base /gantt --out out   # the fragiola.com export (contract v1.9)
```

The rules every change follows are in [`AGENTS.md`](AGENTS.md).

## Licence

[MIT](LICENSE)
