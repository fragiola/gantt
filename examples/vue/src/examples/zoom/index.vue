<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { zoom } from "@fragiola/gantt-vue/zoom";
import { ChevronRight, ZoomIn, ZoomOut } from "@lucide/vue";
import { now, releasePlan, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// Three levels: years over months, months over weeks, months over days; it starts on days.
const FEATURES = [zoom({ level: 2 })] as const;

const LEVELS = ["Months", "Weeks", "Days"];

// Zoom (`zoom()`): Ctrl (or Cmd) and the wheel, or a trackpad's pinch, zoom anchored at the pointer
// (the date under it stays under it); within a level the cell width steps, past its bounds the
// level changes. The buttons run `zoom.in` and `zoom.out`, which keep the view's centre; the zoom is
// model state, so an assistant can zoom without a screen.
// The namespace typed by the registry and the features: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types, typeof FEATURES>();
const model = createGanttModel<Types, typeof FEATURES>(releasePlan(), {
    now,
    features: FEATURES,
});
useThemeRowHeight(model);

// the toolbar's answers, read again after every commit
const zoomed = useModelValue(model, (m) => {
    const { level, cellWidth } = m.get("zoom-level");
    return `${LEVELS[level] ?? level}, ${cellWidth} px`;
});
const canIn = useModelValue(model, (m) => m.can("zoom.in", {}));
const canOut = useModelValue(model, (m) => m.can("zoom.out", {}));
</script>

<template>
    <div :class="styles.page">
        <div :class="styles.toolbar">
            <p role="status" :class="styles.title">{{ zoomed }}</p>
            <button
                type="button"
                aria-label="Zoom out"
                :class="styles.button"
                :disabled="!canOut"
                @click="model.run('zoom.out', {})"
            >
                <ZoomOut :class="styles.icon" />
            </button>
            <button
                type="button"
                aria-label="Zoom in"
                :class="styles.button"
                :disabled="!canIn"
                @click="model.run('zoom.in', {})"
            >
                <ZoomIn :class="styles.icon" />
            </button>
        </div>
        <Gantt.Root :model="model" aria-label="Product release plan" :class="styles.root">
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <div v-if="index === 0" role="columnheader" :class="styles.listHeader">Task</div>
                        <div v-else aria-hidden="true" :class="styles.listSpacer" />
                    </template>
                    <template #default="{ cell }">
                        <Gantt.ScaleCell :cell="cell">
                            <template #render="{ props, state }">
                                <div v-bind="props" :class="styles.scaleCell(state)">{{ labelOf(cell) }}</div>
                            </template>
                        </Gantt.ScaleCell>
                    </template>
                </Gantt.ScaleRow>
            </Gantt.Scale>
            <Gantt.Rows v-slot="{ task }">
                <Gantt.Row>
                    <template #render="{ props, state, children }">
                        <div v-bind="props" :class="styles.row(state)"><component :is="children" /></div>
                    </template>
                    <Gantt.Cell>
                        <template #render="{ props, state, children }">
                            <div v-bind="props" :class="styles.nameCell(state)" :style="styles.indent(state)">
                                <component :is="children" />
                            </div>
                        </template>
                        <Gantt.Toggle :class="styles.toggle"><ChevronRight /></Gantt.Toggle>
                        <span :class="styles.name">{{ nameOf(task) }}</span>
                    </Gantt.Cell>
                    <Gantt.TimelineCell :class="styles.timeline" :aria-label="nameOf(task)">
                        <Gantt.Bar>
                            <template #render="{ props, state, children }">
                                <div v-bind="props" :class="styles.bar(state)"><component :is="children" /></div>
                            </template>
                            <span v-if="task.type === 'milestone'" :class="styles.diamond" />
                            <Gantt.Progress v-else :class="styles.progress" />
                        </Gantt.Bar>
                    </Gantt.TimelineCell>
                </Gantt.Row>
            </Gantt.Rows>
            <Gantt.Links :class="styles.links">
                <!-- the links' layer (aria-hidden, its props), with the arrow its links end in -->
                <template #render="{ props, children }">
                    <svg v-bind="props">
                        <defs>
                            <marker
                                id="zoom-arrow"
                                viewBox="0 0 8 8"
                                refX="7"
                                refY="4"
                                markerWidth="5"
                                markerHeight="5"
                                orient="auto-start-reverse"
                            >
                                <path d="M0 0L8 4L0 8z" :class="styles.arrow" />
                            </marker>
                        </defs>
                        <component :is="children" />
                    </svg>
                </template>
                <template #default="{ linkId }">
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#zoom-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
