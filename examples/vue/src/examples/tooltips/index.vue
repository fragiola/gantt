<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { Tooltip } from "#/components/ui/tooltip";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import BarTooltip from "./bar-tooltip.vue";
import * as styles from "./styles";

// Tooltips, as app code: each bar holds a trigger of Fragiola UI's tooltip over its whole box, and
// the tooltip tells the task's name, dates and progress (read from the model: a summary's follow
// its children). The trigger is not a part of the chart: the engine still takes a press on the bar.
// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(launchPlan(), { now });
useThemeRowHeight(model);
</script>

<template>
    <div :class="styles.page">
        <Tooltip.Provider>
            <Gantt.Root :model="model" aria-label="Website launch" :class="styles.root">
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
                                <BarTooltip :task="task" />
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
                                    id="tooltips-arrow"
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
                        <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#tooltips-arrow)" />
                    </template>
                </Gantt.Links>
            </Gantt.Root>
        </Tooltip.Provider>
    </div>
</template>
