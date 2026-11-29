<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import DateField from "./date-field.vue";
import * as styles from "./styles";

// An inclusive end, as app code: the document's ends are exclusive (a one-day task is
// `2026-12-01` → `2026-12-02`), which is right for arithmetic; people read the last day. The Finish
// column shows `end - 1 day` and writes back `finish + 1 day` (`task.update`), so the person sees
// and types the day the task finishes on.
// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(launchPlan(), { now });
useThemeRowHeight(model);
</script>

<template>
    <div :class="styles.page">
        <Gantt.Root :model="model" :columns="3" aria-label="Website launch" :class="styles.root">
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <template v-if="index === 0">
                            <div role="columnheader" :class="styles.listHeader">Task</div>
                            <div role="columnheader" :class="styles.columnHeader" :style="styles.column(1)">Start</div>
                            <div role="columnheader" :class="styles.columnHeader" :style="styles.column(2)">Finish</div>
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
                        <DateField :task="task" edge="start" />
                    </Gantt.Cell>
                    <Gantt.Cell :column="2" :style="styles.column(2)">
                        <template #render="{ props, state, children }">
                            <div v-bind="props" :class="styles.dataCell(state)"><component :is="children" /></div>
                        </template>
                        <DateField :task="task" edge="finish" />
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
                                id="inclusive-end-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#inclusive-end-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
