# Examples (Angular)

Every example of the gallery in Angular, under the same folder name (its id) as in
`examples/react/src/examples`, with the same behaviour and look under the five themes. This app
renders one alone at `index.html?id=<folder>`. What every framework's examples share (the metadata,
the themes, the embed's messages, the manifest builder, the loader generator and every e2e spec)
lives once in `examples/shared`; the categories, the anatomy and the rules of an example are the
React README's (`examples/react/src/examples/README.md`). This page says what is Angular's own.
Shaped like Calendar's (`fragiola/calendar`, `examples/angular/src/examples/README.md`).

```
examples/angular/src/examples/
  <slug>/index.ts      the example: a standalone component with an inline template, its default export
  <slug>/styles.ts     how it looks: Vue's copy of the React example's styles.ts, the Angular package's types
  <slug>/*.ts          optional siblings, kebab-case: components (an attribute selector on the part they
                       fill, `[taskSpan]`), framework-free modules (copies of React's); shown in the code
                       panel
  _kit/                the demo content and app logic of examples/react's `_kit`: its framework-free
                       files copied, its hooks written as injection functions (`injectThemeRowHeight`,
                       `injectModelValue`)
examples/angular/src/
  components/          the Angular kit: Fragiola UI's pieces as standalone directives and components
                       (atoms/, families/, ui/)
  lib/cn.ts, styles/   `cn` and the theme, copied from examples/react
  embed/               the embed app (main.ts, zoneless) and its overlay promotion (§5.4)
```

## Adding an example

1. Write the React example first (`examples/react/src/examples/<slug>/`), its metadata and its spec
   (`examples/shared`), then the Vue one.
2. Create `src/examples/<slug>/index.ts` and copy Vue's `styles.ts` (the Angular package's name
   for the Vue one, "read by the components" for "read by the SFCs": `tests/examples.test.ts`
   compares them). `pnpm --filter examples-angular dev` serves the embed
   (`http://localhost:5197/?id=<slug>`); `pnpm site:dev` serves every framework's on one port.
3. `pnpm --filter examples-angular e2e` runs every shared spec against this app's embed (after
   `pnpm build`: the embed is built against the packages' `dist`); a spec of an example Angular
   does not have yet is skipped until Angular is one of `COMPLETE_FRAMEWORKS`
   (`examples/shared/e2e/available.ts`).

## An Angular example

- **`index.ts` default-exports a standalone component** whose template puts `[ganttRoot]` on its
  root element, with the parts under it (`imports: [GANTT, …]`, the features' directives from
  their entries: `GanttResizeHandleDirective` from `@fragiola/gantt-angular/drag`). The model is
  the component's own field (`createGanttModel<Types, typeof FEATURES>(…)`, React's
  `useState(() => …)`), so the template reads it directly, and
  `<ng-template ganttRowsItem [ganttRowsItemOf]="model" let-task>` types `task` by its registry
  (React's `<Gantt.Rows<Types>>`). The host is `class: "contents"`, so the example's root is the
  stage's grid item. `injectThemeRowHeight(this.model)` goes in the constructor.
- **Children functions are templates**: `<div ganttScale>` with `<ng-template ganttScaleItem
  let-index="index">`, `<div [ganttScaleRow]="index">` holding the list's header cells first (React's
  `render` on the row) then `<ng-template ganttScaleRowItem let-cell>`, `<div ganttRows>` with
  `<ng-template ganttRowsItem let-task>`, `<svg ganttLinks>` holding its `<defs>` and
  `<ng-template ganttLinksItem let-linkId>` with `<svg:path [ganttLink]="linkId">`. The adapter
  renders each view again only for the row, cell or link that changed. A part React renders only
  in some states is structural: `*ganttBar="let bar"`, `*ganttBaseline`, the previews
  (`*ganttDragPreview="let preview"`, `<svg:path *ganttLinkPreview>`, `*ganttDropIndicator`).
- **Looks in `styles.ts`, bound**: `[class]="styles.toggle"`, never a class string in a template
  and never `cn()` in a component (`tests/examples.test.ts`). A look that is a function of the
  part's state (React's `className={styles.bar}`) reads the directive's state signal through a
  template reference, `#row="ganttRow" [class]="styles.row(row.state())"`, or the structural
  part's context, `*ganttBar="let bar" [class]="styles.bar(bar)"`; a scale cell's and a link's
  state are `undefined` until the input is set: `#cell="ganttScaleCell" [class]="cell.state() &&
  styles.scaleCell(cell.state()!)"`. A style function goes on `[style]`.
- **React's components are sibling components**: one that fills a part sits on the part's own
  element as an attribute (`<div [ganttCell]="1" [taskSpan]="task.id" part="start">`), so no
  element of Angular's own comes between the chart's parts. Inside the root they read the chart
  through the injection functions (`injectGanttValue((model) => …)`, `injectGantt<Types>()`,
  `injectRow()`, `injectBar()`); React's hooks are signals and `computed`s, its effects
  `afterNextRender` and `DestroyRef`. The root's events are outputs (`(taskClick)`, `(linkClick)`,
  `(announce)`); the controlled selection is `[(selected)]` with `GanttSelectionRootDirective`
  (`@fragiola/gantt-angular/selection`).
- **Text is written next to its tags** (`>Task</div>`): a template's line breaks around text are a
  space in the DOM, and the specs read the text exactly.
- **Copyable imports only**: `@angular/core`, `@angular/common`, `@fragiola/gantt-angular` and its
  feature entries, `@lucide/angular`, the kit (`#/components/ui/*`, `#/components/atoms/*`,
  `#/lib/cn`) and relative files.

## The kit

`src/components` is the Angular edition of the Fragiola UI pieces the React examples use (dialog,
field, input, clickable, segmented control, switch, tooltip): the same Tailwind classes,
`data-slot`s and palette roles, written here as standalone directives and components on native
elements (no headless library: the WAI-ARIA patterns, with Base UI's state attributes), icons from
`@lucide/angular`; the dialog, the field, the input, the clickable and the segmented control are
Calendar's Angular kit's. `cn`, the class families and the theme are copies of examples/react's
(`tests/vendored.test.ts` compares them, and checks the kit wears the React kit's classes;
`tests/kit.test.ts` renders each piece). What differs from the React kit is said at the top of
each file.
