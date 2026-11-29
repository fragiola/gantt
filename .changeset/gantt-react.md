---
"@fragiola/gantt-react": minor
---

The React adapter of Fragiola Gantt: the `Gantt` primitives (`Root`, `Scale`, `ScaleRow`,
`ScaleCell`, `Rows`, `Row`, `Cell`, `Toggle`, `TimelineCell`, `Bar`, `Progress`, `Links`, `Link`)
and their part hooks, `useGantt`, `useGanttValue`, `createGanttRef` and `useGanttRef`, one entry per
feature with its parts (`ResizeHandle`, `ProgressHandle`, `DragPreview`, `LinkHandle`,
`LinkPreview`, `DropIndicator`, `Baseline`), and the whole core re-exported. Each part subscribes to
its own slice: a drag frame renders only the dragged bar, its links and its summaries; a scroll only
the rows entering the window.
