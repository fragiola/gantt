<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { DECEMBER, link as linkOf, now, type Types, task } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

// The four link types, a pair of tasks each. A link runs from its predecessor to its successor; its
// type says which end of each it ties: finish-to-start (the successor starts after the predecessor
// finishes), start-to-start, finish-to-finish and start-to-finish. The core routes each path as
// logical points; the app draws it (`data-link-type` styles each type its own way here).
const PAIRS = [
    ["fs", "Finish to start", "finish-to-start"],
    ["ss", "Start to start", "start-to-start"],
    ["ff", "Finish to finish", "finish-to-finish"],
    ["sf", "Start to finish", "start-to-finish"],
] as const;

function document() {
    return {
        version: 1 as const,
        tasks: PAIRS.flatMap(([id, name], i) => {
            const day = 1 + i * 4;
            const at = (d: number) => `2026-12-${String(d).padStart(2, "0")}`;
            return [
                task(`${id}-a`, `${name}: A`, at(day), at(day + 3)),
                task(`${id}-b`, `${name}: B`, at(day + 2), at(day + 5)),
            ];
        }),
        links: PAIRS.map(([id, , type]) => linkOf(`${id}-a`, `${id}-b`, type)),
        settings: { range: DECEMBER, cellWidth: 40 },
    };
}

// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(document(), { now });
useThemeRowHeight(model);
</script>

<template>
    <div :class="styles.page">
        <Gantt.Root :model="model" aria-label="The four link types" :class="styles.root">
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
                                id="link-types-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.typedLink" marker-end="url(#link-types-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
