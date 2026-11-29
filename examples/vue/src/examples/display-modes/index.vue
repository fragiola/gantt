<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { onMounted, ref, watch } from "vue";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

type Mode = "both" | "list" | "chart";

const MODES: { mode: Mode; label: string }[] = [
    { mode: "both", label: "Both" },
    { mode: "list", label: "List" },
    { mode: "chart", label: "Chart" },
];

const MIN = 120;
const MAX = 480;

// Display modes and a resizer, as app code: the list only, the chart only, or both, chosen with a
// segmented control (the app hides parts by their `data-gantt-part`, so one treegrid stays one), and
// a separator of the app's that sets the list's width, a custom property, by pointer or by the
// arrow keys. The package ships no display mode and no resizer.
// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(launchPlan(), { now });
useThemeRowHeight(model);
const mode = ref<Mode>("both");
const width = ref(240);
let drag: { x: number; width: number } | null = null;
const rtl = () =>
    getComputedStyle(document.documentElement).direction === "rtl";
const resize = (next: number) => {
    width.value = Math.min(MAX, Math.max(MIN, Math.round(next)));
};

// the engine measures the list's width when the chart resizes or the model commits: a new list
// width alone is neither, so the same row height is set again (a commit, nothing changes), once
// the DOM shows the new mode or width
const remeasure = () => {
    model.run("settings.set", {
        settings: { rowHeight: model.get("row-height") },
    });
};
onMounted(remeasure);
watch([mode, width], remeasure, { flush: "post" });

function onKeydown(event: KeyboardEvent) {
    const step = event.shiftKey ? 48 : 16;
    const forward = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) resize(width.value + step);
    else if (event.key === back) resize(width.value - step);
    else if (event.key === "Home") resize(MIN);
    else if (event.key === "End") resize(MAX);
    else return;
    event.preventDefault();
}

function onPointerdown(event: PointerEvent) {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag = { x: event.clientX, width: width.value };
}

function onPointermove(event: PointerEvent) {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    resize(drag.width + (rtl() ? -dx : dx));
}

function onPointerup() {
    drag = null;
}
</script>

<template>
    <div :class="styles.page">
        <div :class="styles.toolbar">
            <SegmentedControl.Root v-model="mode" aria-label="Show">
                <SegmentedControl.Item v-for="item in MODES" :key="item.mode" :value="item.mode">{{ item.label }}</SegmentedControl.Item>
            </SegmentedControl.Root>
        </div>
        <div :class="styles.frame">
            <Gantt.Root
                :model="model"
                aria-label="Website launch"
                :data-mode="mode"
                :class="styles.chartRoot"
                :style="{ '--name': `${width}px` }"
            >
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
                                    id="display-modes-arrow"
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
                        <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#display-modes-arrow)" />
                    </template>
                </Gantt.Links>
            </Gantt.Root>
            <!-- the window splitter pattern: a focusable separator -->
            <div
                v-if="mode === 'both'"
                role="separator"
                aria-orientation="vertical"
                aria-label="Task list width"
                :aria-valuenow="width"
                :aria-valuemin="MIN"
                :aria-valuemax="MAX"
                tabindex="0"
                :class="styles.resizer"
                :style="{ insetInlineStart: `${width + 1}px` }"
                @keydown="onKeydown"
                @pointerdown="onPointerdown"
                @pointermove="onPointermove"
                @pointerup="onPointerup"
            />
        </div>
    </div>
</template>
