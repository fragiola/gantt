# @fragiola/gantt-react

Composable, headless React primitives for [`@fragiola/gantt`](https://www.npmjs.com/package/@fragiola/gantt): an accessible Gantt chart
(a task treegrid beside a virtualised timeline, dependency links, drag, linking, zoom, reorder)
that you assemble and style yourself. No CSS, no icons, no text.

```tsx
import { Gantt } from "@fragiola/gantt-react";
import { drag, ResizeHandle } from "@fragiola/gantt-react/drag";

const features = [drag()] as const;

<Gantt.Root defaultDocument={doc} features={features} aria-label="Release plan" style={{ height: 480 }}>
    <Gantt.Scale>{(_row, index) => <Gantt.ScaleRow index={index}>{renderCell}</Gantt.ScaleRow>}</Gantt.Scale>
    <Gantt.Rows>{renderRow}</Gantt.Rows>
    <Gantt.Links>{(id) => <Gantt.Link linkId={id} />}</Gantt.Links>
</Gantt.Root>;
```

Docs, examples and the API reference: [fragiola.com/gantt](https://fragiola.com/gantt).

MIT © Mauro de Souza
