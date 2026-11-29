# Examples

Each folder is one example of the site's gallery (`fragiola.com/gantt/examples/<folder>`), rendered
alone by this app at `index.html?id=<folder>`. Shaped like Calendar's examples
(`fragiola/calendar`, `examples/react/src/examples/README.md`).

```
src/examples/
  <slug>/index.tsx     the example (default export, "use client")
  <slug>/styles.ts     how it looks: one class string (or state function) per part
  <slug>/*.ts(x)       optional sibling files, shown in the code panel (an editor, a menu)
  _kit/                shared demo content and app logic (the projects, the text from data, the
                       theme's row height, a model value outside the chart, undo); no chart
                       assembly, no styles
```

What every framework's examples share, and no reader copies, lives once in `examples/shared`
(`examples-shared`, private), so a Vue or Angular app of the same examples reuses it:

```
examples/shared/
  src/meta/<slug>.ts   each example's metadata: title, description, category, order, features,
                       docs link, layout, height (one file per example, for every framework)
  src/meta-types.ts    its shape, the categories and the default heights
  src/themes/          the five themes (one CSS file each, values only) and their list
  src/embed/messages.ts  the embed's messages to the site (`fragiola:example:*`)
  scripts/             the examples finder, the manifest builder, the loader generator
  e2e/                 every Playwright spec (smoke, themes, iframe, perf, examples/<slug>.spec.ts),
                       run against each framework's embed (`examplesE2eConfig`)
  tests/               the metadata, themes, contrast and e2e-helper checks
```

A folder without metadata, or metadata that no framework app has a folder for, fails
`examples/shared/tests/meta.test.ts`.

## Categories

| category | what belongs in it |
|---|---|
| `basics` | how a chart is assembled and what it shows: getting started, a project plan with list columns, the link types, summaries and milestones, right to left, read only |
| `interaction` | what a person does: drag, resize and progress, linking, zoom, reorder and indent, selection |
| `scheduling` | time as the model counts it: working time, auto-scheduling and the critical path, baselines |
| `data` | the model at scale: a large project of 10 000 tasks and links |
| `recipes` | app policy the package leaves to the app: a task editor, a toolbar, a context menu, tooltips, deleting a link, display modes with a resizer, undo, an inclusive end |

## Adding an example

1. Create `src/examples/<slug>/index.tsx` and `styles.ts`, and its metadata in
   `examples/shared/src/meta/<slug>.ts` (see `meta-types.ts`).
2. `pnpm dev` at the root lists it in the playground (`apps/playground`), with hot reload, the five
   themes and its source. The embed alone is `pnpm --filter examples-react dev`
   (`http://localhost:5197/?id=<slug>`, it regenerates the loaders).
3. The smoke e2e visits it in every theme and inside an iframe. Add a spec for its main behaviour
   in `examples/shared/e2e/examples/<slug>.spec.ts`: it reaches the example only through
   `data-gantt-part`, `data-task-id`, `data-link-id`, `data-date`, roles, accessible names and test
   ids, so every framework's embed runs it unchanged. The specs run on a fixed clock (Tuesday
   2026-12-01, 12:00 in New York).

## Anatomy of an example

A reader opens `index.tsx` and sees the logic first: what is rendered, how the chart is assembled,
which API is called. How it looks is one click away, in `styles.ts`.

- **The example assembles the chart itself** (`<Gantt.Root>` and its parts in `index.tsx`): `_kit/`
  never renders a primitive (`tests/examples.test.ts`).
- **Stable children functions**: `Gantt.Scale`, `Gantt.ScaleRow`, `Gantt.Rows` and `Gantt.Links`
  get functions declared outside the component, so a change renders only the rows, cells and links
  it touched.
- **Copyable imports only**: `react`, `@fragiola/gantt-react` and its feature entries,
  `lucide-react`, Fragiola UI through `#/components/ui/*` and `#/components/atoms/*`, `#/lib/cn`,
  and relative files.
- **Classes live in `styles.ts`**: no class string and no `cn()` in a `.tsx`. A part whose look
  follows its state takes a function of its state (`className={styles.bar}`).
- **Theme-agnostic**: colours are Fragiola UI's palette roles, a bar takes a palette
  (`palette-blue`), and sizes and shapes are the theme's `--gt-*` tokens
  (`h-(--gt-bar-height)`). The row height is the model's (`settings.rowHeight`: the engine places
  the rows), so every example hands it the theme's `--gt-row-height` (`_kit/theme.ts`).
- **The chart's geometry** is the adapter's: rows, bars, scale cells and links place themselves.
  The list is `--list` wide (its name column `--name`, each other column `--col`), its cells sticky
  at the inline start with an opaque background.
- **Text is the app's**: names come from the tasks' data, dates as `Intl` parts (`labelOf`) or the
  kit's formatters (`_kit/format.ts`); an end is exclusive in the document and shown as the last day.
- **Names are the app's**: the treegrid's `aria-label`, a timeline cell's, an icon button's label.
- **A modal covers the page**: a `Dialog` an example opens is promoted over the site's page by the
  embed (`src/embed/overlay-promotion.ts`); the example itself knows nothing about it.
