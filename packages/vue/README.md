# @fragiola/gantt-vue

Composable, headless Vue 3 primitives and composables for [`@fragiola/gantt`](https://www.npmjs.com/package/@fragiola/gantt): an
accessible Gantt chart (a task treegrid beside a virtualised timeline, dependency links, drag,
linking, zoom, reorder) that you assemble and style yourself. No CSS, no icons, no text.

```vue
<script setup lang="ts">
import { Gantt } from "@fragiola/gantt-vue";
import { drag, ResizeHandle } from "@fragiola/gantt-vue/drag";

const features = [drag()] as const;
</script>

<template>
    <Gantt.Root :default-document="doc" :features="features" aria-label="Release plan" style="height: 480px">
        <Gantt.Scale v-slot="{ index }">
            <Gantt.ScaleRow :index="index" v-slot="{ cell }">
                <Gantt.ScaleCell :cell="cell" />
            </Gantt.ScaleRow>
        </Gantt.Scale>
        <Gantt.Rows v-slot="{ task }">
            <Gantt.Row>
                <Gantt.Cell>{{ task.id }}</Gantt.Cell>
                <Gantt.TimelineCell>
                    <Gantt.Bar><ResizeHandle edge="end" /></Gantt.Bar>
                </Gantt.TimelineCell>
            </Gantt.Row>
        </Gantt.Rows>
        <Gantt.Links v-slot="{ linkId }"><Gantt.Link :link-id="linkId" /></Gantt.Links>
    </Gantt.Root>
</template>
```

Docs, examples and the API reference: [fragiola.com/gantt](https://fragiola.com/gantt).

MIT © Mauro de Souza
