<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { ref } from "vue";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import LinkBar from "./link-bar.vue";
import * as styles from "./styles";

// Deleting a link, as app code: a click on a link (`@link-click`, a press that is not a gesture)
// selects it, and a button of the app's removes it (`link.remove`), as does Delete while it is
// selected. Each link is drawn twice: a wide transparent stroke to hit, the visible one over it.
// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(launchPlan(), { now });
useThemeRowHeight(model);
const selected = ref<string | null>(null);
const done = () => {
    selected.value = null;
};
</script>

<template>
    <div :class="styles.page">
        <LinkBar :model="model" :link-id="selected" @done="done" />
        <Gantt.Root
            :model="model"
            aria-label="Website launch"
            :class="styles.root"
            @link-click="(event) => (selected = event.linkId)"
            @task-click="done"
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
                                id="link-delete-arrow"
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
                    <!-- a link drawn twice: a wide transparent stroke to hit, the visible line over it;
                         the link's props (its data-*, its hit testing) go on the group, its `d` on both -->
                    <Gantt.Link :link-id="linkId">
                        <template #render="{ props }">
                            <g v-bind="props" :d="undefined" :class="styles.linkGroup">
                                <path :d="props.d as string" :class="styles.hit" />
                                <path :d="props.d as string" :class="styles.link" marker-end="url(#link-delete-arrow)" />
                            </g>
                        </template>
                    </Gantt.Link>
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
