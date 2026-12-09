<div align="center" id="top">
  <img src=".github/assets/cover.png" width="900" alt="Gantt" />

  <a href="https://fragiola.com/gantt/examples">Demo</a> &#xa0; | &#xa0; <a href="https://fragiola.com/gantt/docs/getting-started/introduction">Docs</a> &#xa0; | &#xa0; <a href="https://www.npmjs.com/package/@fragiola/gantt">npm</a>
</div>

<div align="center">
  <h1>Gantt</h1>
  <h3>A Gantt chart for React, Vue and Angular: all the behaviour, none of the looks.</h3>
</div>

<p align="center">
  <a href="https://github.com/fragiola/gantt/fork" target="_blank">
    <img src="https://img.shields.io/github/forks/fragiola/gantt?" alt="Badge showing the total of project forks"/>
  </a>

  <a href="https://github.com/fragiola/gantt/stargazers" target="_blank">
    <img src="https://img.shields.io/github/stars/fragiola/gantt?" alt="Badge showing the total of project stars"/>
  </a>

  <a href="https://github.com/fragiola/gantt/commits/main" target="_blank">
    <img src="https://img.shields.io/github/commit-activity/m/fragiola/gantt?" alt="Badge showing average commit frequency per month"/>
  </a>

  <a href="https://github.com/fragiola/gantt/commits/main" target="_blank">
    <img src="https://img.shields.io/github/last-commit/fragiola/gantt?" alt="Badge showing when the last commit was made"/>
  </a>

  <a href="https://github.com/fragiola/gantt/issues" target="_blank">
    <img src="https://img.shields.io/github/issues/fragiola/gantt?" alt="Badge showing the total of project issues"/>
  </a>

  <a href="https://github.com/fragiola/gantt/pulls" target="_blank">
    <img src="https://img.shields.io/github/issues-pr/fragiola/gantt?" alt="Badge showing the total of project pull-requests"/>
  </a>

  <a href="https://www.npmjs.com/package/@fragiola/gantt" target="_blank">
    <img src="https://img.shields.io/npm/v/@fragiola/gantt?color=cb3837" alt="Badge showing the published package version"/>
  </a>

  <a href="https://www.npmjs.com/package/@fragiola/gantt" target="_blank">
    <img src="https://img.shields.io/npm/dm/@fragiola/gantt?color=cb3837" alt="Badge showing the package downloads per month"/>
  </a>

  <a href="https://github.com/fragiola/gantt/blob/main/LICENSE" target="_blank">
    <img src="https://img.shields.io/github/license/fragiola/gantt?color=f85149" alt="Badge showing project license type"/>
  </a>
</p>

<p align="center">
  <a href="#dart-about">About</a> &#xa0; | &#xa0;
  <a href="#sparkles-features">Features</a> &#xa0; | &#xa0;
  <a href="#package-packages">Packages</a> &#xa0; | &#xa0;
  <a href="#inbox_tray-installation">Installation</a> &#xa0; | &#xa0;
  <a href="#wrench-usage">Usage</a> &#xa0; | &#xa0;
  <a href="https://fragiola.com/gantt/docs/getting-started/introduction">Docs</a> &#xa0; | &#xa0;
  <a href="#hammer_and_wrench-development">Development</a> &#xa0; | &#xa0;
  <a href="#memo-license">License</a>
</p>

## :dart: About ##

Project plans, roadmaps and production schedules all need the same thing: a task list beside a timeline, where people drag a bar to a new date, draw a dependency and see what slips. **Most Gantt widgets ship that behaviour glued to their own markup, CSS, toolbars and menus, and bending them to your design costs more than the chart itself.** 😩

**Gantt is a headless, accessible Gantt chart, part of the [Fragiola](https://fragiola.com) ecosystem.** A framework-free core holds the tasks, the dependencies and the time scale and lays them out; thin adapters for React, Vue and Angular render them as composable, unstyled primitives: a task tree, a timeline with bars, milestones and dependency links. The state is exposed as `data-*` attributes and ARIA, so any styling works. You bring the looks. 🎨

**Small and fast first: zero runtime dependencies, opt-in features, virtualised rows and time axis.** Every change is a named command run through your middleware, and each task's data is typed by your own registry (`createGanttModel<Types>`), so your app, a back-end or an AI assistant can drive the chart. 🤖

&#xa0;

https://github.com/user-attachments/assets/1ef5f81f-1d36-4634-a261-d81602ab4011

## :sparkles: Features ##

- :deciduous_tree: **One treegrid**: the task list and the timeline are one APG treegrid in one scroll container, so the list never drifts from its bars.

- :card_index_dividers: **Summaries and milestones**: a task tree of any depth, with summary tasks and milestones, expanded and collapsed.

- :link: **Dependency links**: the four link types, drawn by dragging from a handle or by keyboard, with cycles refused.

- :point_up_2: **Move, resize and progress**: by pointer, touch or keyboard, previewed before one command per drop commits it.

- :arrow_up_down: **Reorder and indent**: drag a row's whole branch before, after or inside another, or move it with Alt and the arrows.

- :mag: **Zoom**: levels of scales and cell widths, by commands, Ctrl or Cmd and the wheel, or a pinch, keeping the date under the pointer.

- :briefcase: **Working time and auto-scheduling**: working days, hours and holidays, and tasks scheduled over their links with a signed lag.

- :chart_with_upwards_trend: **Critical path and baselines**: the tasks whose delay delays the project, every task's slack, and the planned span drawn under each bar.

- :zap: **Virtualised**: rows, time cells and links, so ten thousand tasks scroll smoothly.

- :jigsaw: **A typed JSON model**: load it, save it, and veto or rewrite every command with middleware; right-to-left layouts included.

## :package: Packages ##

| Package | Description | Version |
| --- | --- | --- |
| [`@fragiola/gantt`](packages/core) | Framework-free core: the document, the model and its commands, the time scale, the layout, the engine and the opt-in features. | <img src="https://img.shields.io/npm/v/@fragiola/gantt?color=cb3837" alt="@fragiola/gantt version"/> |
| [`@fragiola/gantt-react`](packages/react) | The `Gantt.*` primitives and their hooks for React 19, one entry per feature with its parts, and the whole core re-exported. | <img src="https://img.shields.io/npm/v/@fragiola/gantt-react?color=cb3837" alt="@fragiola/gantt-react version"/> |
| [`@fragiola/gantt-vue`](packages/vue) | The `Gantt.*` components and their composables for Vue 3.5, `typedGantt`, one entry per feature with its parts, and the whole core re-exported. | <img src="https://img.shields.io/npm/v/@fragiola/gantt-vue?color=cb3837" alt="@fragiola/gantt-vue version"/> |
| [`@fragiola/gantt-angular`](packages/angular) | Standalone, zoneless Angular 22 directives and their injection functions, one secondary entry per feature, and the whole core re-exported. | <img src="https://img.shields.io/npm/v/@fragiola/gantt-angular?color=cb3837" alt="@fragiola/gantt-angular version"/> |

## :inbox_tray: Installation ##

An app installs one package, the one for its framework: it brings the whole core with it.

```bash
# React
$ pnpm add @fragiola/gantt-react

# Vue
$ pnpm add @fragiola/gantt-vue

# Angular
$ pnpm add @fragiola/gantt-angular
```

Code that renders nothing (a server handling plan JSON, a script, a test) can use the core alone: `pnpm add @fragiola/gantt`.

* Peer dependencies: `react` and `react-dom` ^19, `vue` ^3.5, or `@angular/core` ^22 (zoneless, no `zone.js`);
* Every package is ESM only, with `"sideEffects": false` and no other runtime dependency;
* Everything beyond the chart itself is an opt-in feature on its own entry (`/selection`, `/drag`, `/linking`, `/zoom`, `/working-time`, `/scheduling`, `/critical-path`, `/baselines`, `/reorder`), so a chart that never drags ships none of the drag code.

## :wrench: Usage ##

A chart is JSON, typed by your registry. Create the model once, then render it: you write the markup of every scale row, row and link.

```tsx
import {
  createGanttModel,
  Gantt,
  type GanttDocument,
  type GanttTask,
  type GanttTypes,
  type ScaleCell,
  type ScaleRow,
} from "@fragiola/gantt-react";
import { drag, ResizeHandle } from "@fragiola/gantt-react/drag";
import { useState } from "react";

// What your tasks carry: each kind and the type of its data.
interface Types extends GanttTypes {
  readonly kinds: { phase: { owner: string } };
}

// Tasks in a flat array (a child names its parent), links between them, and the scale.
// Ends are exclusive: a one-day task runs from `2026-12-01` to `2026-12-02`.
const plan: GanttDocument<Types> = {
  version: 1,
  tasks: [
    { id: "launch", type: "summary", kind: "phase", data: { owner: "Ana" } },
    { id: "design", parentId: "launch", type: "task", start: "2026-12-01", end: "2026-12-04", progress: 0.6, kind: "phase", data: { owner: "Ana" } },
    { id: "build", parentId: "launch", type: "task", start: "2026-12-04", end: "2026-12-11", kind: "phase", data: { owner: "Rui" } },
    { id: "release", type: "milestone", start: "2026-12-11", kind: "phase", data: { owner: "Rui" } },
  ],
  links: [
    { id: "design-build", fromTaskId: "design", toTaskId: "build", type: "finish-to-start" },
    { id: "build-release", fromTaskId: "build", toTaskId: "release", type: "finish-to-start" },
  ],
  settings: {
    scales: [
      { unit: "month", step: 1 },
      { unit: "day", step: 1 },
    ],
    cellWidth: 40,
    rowHeight: 36,
  },
};

// Opt-in features, each on its own entry: this chart drags and resizes.
const features = [drag()] as const;

export function ProjectPlan() {
  const [model] = useState(() => createGanttModel<Types, typeof features>(plan, { features }));

  return (
    <Gantt.Root model={model} aria-label="Launch plan" style={{ height: 320 }}>
      <Gantt.Scale>{scaleRow}</Gantt.Scale>
      <Gantt.Rows<Types>>{row}</Gantt.Rows>
      <Gantt.Links>{(linkId) => <Gantt.Link linkId={linkId} className="link" />}</Gantt.Links>
    </Gantt.Root>
  );
}

// Children functions declared outside the component: a change re-renders only what it touched.
function scaleRow(_row: ScaleRow, index: number) {
  return (
    <Gantt.ScaleRow
      index={index}
      className="scale-row"
      render={(props) => (
        <div {...props}>
          <div role="columnheader">{index === 0 ? "Task" : ""}</div>
          {props.children}
        </div>
      )}
    >
      {scaleCell}
    </Gantt.ScaleRow>
  );
}

// A scale cell's label is `Intl` parts in the chart's locale.
function scaleCell(cell: ScaleCell) {
  return <Gantt.ScaleCell cell={cell}>{cell.parts.map((part) => part.value).join("")}</Gantt.ScaleCell>;
}

// One treegrid row: the task's cell in the list and its bar in the timeline.
function row(task: GanttTask<Types>) {
  return (
    <Gantt.Row<Types> className="row">
      <Gantt.Cell className="name">
        <Gantt.Toggle>▸</Gantt.Toggle>
        {task.id}
      </Gantt.Cell>
      <Gantt.TimelineCell aria-label={`${task.id} bar`} className="timeline">
        <Gantt.Bar className="bar">
          <Gantt.Progress className="progress" />
          <ResizeHandle edge="start" />
          <ResizeHandle edge="end" />
        </Gantt.Bar>
      </Gantt.TimelineCell>
    </Gantt.Row>
  );
}
```

The styles, the other features, the same chart in Vue and Angular and the full API are in the [documentation](https://fragiola.com/gantt/docs/getting-started/introduction). Every example runs live on [fragiola.com](https://fragiola.com/gantt/examples).

## :hammer_and_wrench: Development ##

Requires [Node](https://nodejs.org) 24 or newer and [pnpm](https://pnpm.io) 12.

```bash
# Clone this project
$ git clone https://github.com/fragiola/gantt

# Access
$ cd gantt

# Install dependencies
$ pnpm install

# Playground on http://localhost:5173: the examples, scenarios and fixtures
$ pnpm dev

# Biome, the source layout and the generated command reference
$ pnpm check
$ pnpm typecheck

# Unit and component tests
$ pnpm test

# Build every package, with the .d.ts check and the features' bundle guard
$ pnpm build

# Size report and benchmarks
$ pnpm size
$ pnpm bench

# Pack and lint every package as it would be published
$ pnpm check:package

# Every Playwright suite (after pnpm build)
$ pnpm e2e

# The fragiola.com export (contract v1.9)
$ pnpm site:export --base /gantt --out out
```

Contributors and agents: read [AGENTS.md](AGENTS.md) first. Releases go to npm through Changesets and npm trusted publishing ([docs/releasing.md](docs/releasing.md)).

## :memo: License ##

This project is licensed under the MIT License. For more details, please refer to the [LICENSE](LICENSE) file.

Gantt was studied from SVAR React Gantt and written from scratch; the behaviour notes are in [docs/survey.md](docs/survey.md).


Made with :heart: by <a href="https://github.com/fragiola" target="_blank">Fragiola</a>

&#xa0;

<a href="#top">Back to top</a>
