<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { drag } from "@fragiola/gantt-vue/drag";
import { workingTime } from "@fragiola/gantt-vue/working-time";
import { ChevronRight } from "@lucide/vue";
import { link as linkOf, milestone, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";
import Working from "./working.vue";

const FEATURES = [workingTime(), drag()] as const;

// Working time (`workingTime()`): Monday to Friday, with the Christmas and New Year holidays as
// exceptions. Durations count working days: a task moved by a drag keeps its working length (its end
// skips the weekend), a moved start lands on a working day, and a resize snaps to working
// boundaries. Non-working scale cells carry `data-non-working`, which the theme shades.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("survey", "Site survey", "2026-12-14", "2026-12-17"),
            task("permits", "Permits", "2026-12-17", "2026-12-23"),
            task("foundation", "Foundation", "2026-12-28", "2027-01-05"),
            task("frame", "Framing", "2027-01-05", "2027-01-12"),
            milestone("handover", "Handover", "2027-01-12"),
        ],
        links: [
            linkOf("survey", "permits"),
            linkOf("permits", "foundation"),
            linkOf("foundation", "frame"),
            linkOf("frame", "handover"),
        ],
        settings: {
            range: { start: "2026-12-13", end: "2027-01-17" },
            cellWidth: 36,
            workingTime: {
                weekdays: [1, 2, 3, 4, 5],
                exceptions: [
                    { date: "2026-12-24", working: false },
                    { date: "2026-12-25", working: false },
                    { date: "2027-01-01", working: false },
                ],
            },
        },
    };
}

// The namespace typed by the registry and the features: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types, typeof FEATURES>();
const model = createGanttModel<Types, typeof FEATURES>(document(), {
    now,
    features: FEATURES,
});
useThemeRowHeight(model);
</script>

<template>
    <div :class="styles.page">
        <Gantt.Root :model="model" :columns="2" aria-label="Construction schedule" :class="styles.root">
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <template v-if="index === 0">
                            <div role="columnheader" :class="styles.listHeader">Task</div>
                            <div role="columnheader" :class="styles.columnHeader" :style="styles.column(1)">Working days</div>
                        </template>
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
                    <Gantt.Cell :column="1" :style="styles.column(1)">
                        <template #render="{ props, state, children }">
                            <div v-bind="props" :class="styles.dataCell(state)"><component :is="children" /></div>
                        </template>
                        <Working :task-id="task.id" />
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
                                id="working-time-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#working-time-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
