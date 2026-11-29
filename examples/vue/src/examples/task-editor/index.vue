<script setup lang="ts">
import {
    createGanttModel,
    type EngineEvent,
    typedGantt,
} from "@fragiola/gantt-vue";
import { ChevronRight } from "@lucide/vue";
import { computed, ref } from "vue";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import Dates from "./dates.vue";
import TaskEditor from "./editor.vue";
import * as styles from "./styles";

// A task editor, as app code: a click on a task (its row or its bar, a press that is not a gesture:
// `@task-click`) opens a dialog of the app's to edit its name, its dates and its progress. Saving
// runs one `batch`, so a refused date changes nothing. The package ships no editor and no dialog.
// The namespace typed by the registry: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types>();
const model = createGanttModel<Types>(launchPlan(), { now });
useThemeRowHeight(model);
const editing = ref<string | null>(null);
const task = computed(() =>
    editing.value === null
        ? undefined
        : model.get("task-by", { id: editing.value }),
);

const onTaskClick = (event: Extract<EngineEvent, { type: "task-click" }>) => {
    // the toggle expands and collapses: not an edit
    const target = event.event.target as Element | null;
    if (target?.closest('[data-gantt-part="toggle"]')) return;
    editing.value = event.taskId;
};

const onKeydown = (event: KeyboardEvent) => {
    // Enter on a list cell opens its task's editor too
    const cell = (event.target as Element).closest('[data-gantt-part="cell"]');
    const id = cell?.closest("[data-task-id]")?.getAttribute("data-task-id");
    if (event.key !== "Enter" || !id) return;
    // the Enter that opens the dialog must not also press its first button
    event.preventDefault();
    editing.value = id;
};
</script>

<template>
    <div :class="styles.page">
        <p :class="styles.status">Click a task to edit it.</p>
        <Gantt.Root
            :model="model"
            :columns="2"
            aria-label="Website launch"
            :class="styles.root"
            @task-click="onTaskClick"
            @keydown="onKeydown"
        >
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <template v-if="index === 0">
                            <div role="columnheader" :class="styles.listHeader">Task</div>
                            <div role="columnheader" :class="styles.columnHeader" :style="styles.column(1)">Dates</div>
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
                        <Dates :task-id="task.id" />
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
                                id="task-editor-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#task-editor-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
        <TaskEditor :model="model" :task="task" @close="editing = null" />
    </div>
</template>
