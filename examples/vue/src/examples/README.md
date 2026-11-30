# Examples (Vue)

Every example of the gallery in Vue, under the same folder name (its id) as in
`examples/react/src/examples`, with the same behaviour and look under the five themes. This app
renders one alone at `index.html?id=<folder>`. What every framework's examples share (the metadata,
the themes, the embed's messages, the manifest builder, the loader generator and every e2e spec)
lives once in `examples/shared`; the categories, the anatomy and the rules of an example are the
React README's (`examples/react/src/examples/README.md`). This page says what is Vue's own. Shaped
like Calendar's (`fragiola/calendar`, `examples/vue/src/examples/README.md`).

```
examples/vue/src/examples/
  <slug>/index.vue     the example (a single-file component, `<script setup lang="ts">`)
  <slug>/styles.ts     how it looks: the React example's styles.ts, the Vue package's types
  <slug>/*.vue, *.ts   optional siblings, kebab-case: components (`task-span.vue`), composables,
                       framework-free modules (copies of React's); shown in the code panel
  _kit/                the demo content and app logic of examples/react's `_kit`: its
                       framework-free files copied, its hooks written as composables of the same
                       names (`useThemeRowHeight`, `useModelValue`)
examples/vue/src/
  components/          the Vue kit: Fragiola UI's pieces over Reka UI (atoms/, families/, ui/)
  lib/cn.ts, styles/   `cn` and the theme, copied from examples/react
  embed/               the embed app (main.ts) and its overlay promotion (§5.4)
```

## Adding an example

1. The React example comes first (`examples/react/src/examples/<slug>/`), with its metadata and its
   spec (`examples/shared`).
2. Create `src/examples/<slug>/index.vue` and copy `styles.ts` (the Vue package's name for the
   React one, "read by the SFCs" for "read by index.tsx": `tests/examples.test.ts` compares them).
   `pnpm --filter examples-vue dev` serves the embed (`http://localhost:5197/?id=<slug>`).
3. `pnpm --filter examples-vue e2e` runs every shared spec against this app's embed (after
   `pnpm build`: the embed is built against the packages' `dist`); a spec of an example Vue does
   not have yet is skipped until Vue is one of `COMPLETE_FRAMEWORKS`
   (`examples/shared/e2e/available.ts`).

## A Vue example

- **`index.vue` renders `<Gantt.Root>`**, with the parts under it, as the React one does. A
  template passes no type argument (React's `<Gantt.Rows<Types>>`): the namespace is typed by the
  registry and the features in `index.vue`, `const Gantt = typedGantt<Types, typeof features>()`,
  so the slots' `task` is a task of `Types` and `v-model:selected` compiles with `selection()` (the
  plain `Gantt.Root` infers the features from its `model` too; the registry needs `typedGantt`). The
  model is a plain `const` (React's `useState(() => createGanttModel(…))`): it never changes.
- **Children functions are template slots**, never render functions: `<Gantt.Scale
  v-slot="{ index }">`, `<Gantt.ScaleRow :index="index">` with `#start` (the list's header cells,
  React's `render` on the row) and `#default="{ cell }"`, `<Gantt.Rows v-slot="{ task }">`,
  `<Gantt.Links>` with `#default="{ linkId }"`. The adapter calls each one again only for the row,
  cell or link that changed.
- **Looks in `styles.ts`, bound**: `:class="styles.toggle"`, never a class string in a template and
  never `cn()` in a `.vue` (`tests/examples.test.ts`). A Vue part takes a plain `class` and `style`:
  a look that is a function of the part's state (React's `className={styles.bar}`) goes on the
  element of its `#render` slot, the part's content in it:

  ```vue
  <Gantt.Bar>
      <template #render="{ props, state, children }">
          <div v-bind="props" :class="styles.bar(state)"><component :is="children" /></div>
      </template>
      <Gantt.Progress :class="styles.progress" />
  </Gantt.Bar>
  ```

  React's `render` that wraps a part (the links' `<svg>` with its arrow marker) is the same slot.
- **React's components are sibling SFCs** (`project-plan/task-span.vue`), its hooks composables
  called in `setup`: `useGanttValue(read)` is a computed, `useState` a `ref` (or a `const`), an
  effect `watch` or `onMounted`/`onBeforeUnmount`. The root's events are listeners (`@task-click`,
  `@link-click`, `@announce`); feature parts come from their entries (`import { ResizeHandle } from
  "@fragiola/gantt-vue/drag"`).
- **Text is written next to its tags** (`>Task</div>`): a template's line breaks around text are a
  space in the DOM, and the specs read the text exactly.
- **Copyable imports only**: `vue`, `@fragiola/gantt-vue` and its feature entries, `@lucide/vue`,
  the kit (`#/components/ui/*`, `#/components/atoms/*`, `#/lib/cn`) and relative files.

## The kit

`src/components` is the Vue edition of the Fragiola UI pieces the React examples use (dialog,
field, input, clickable, segmented control, switch, tooltip): the same Tailwind classes, palette
roles and `data-slot`s, over Reka UI instead of Fragiola Primitives, icons from `@lucide/vue`. `cn`
and the theme are copies of examples/react's (`tests/vendored.test.ts` compares them, and checks
the kit wears the React kit's classes). What differs from the React kit is said at the top of each
file.
