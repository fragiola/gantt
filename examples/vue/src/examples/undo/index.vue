<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { drag, ResizeHandle } from "@fragiola/gantt-vue/drag";
import { LinkHandle, LinkPreview, linking } from "@fragiola/gantt-vue/linking";
import { ChevronRight, Redo2, Undo2 } from "@lucide/vue";
import { computed, onBeforeUnmount, onMounted, shallowRef } from "vue";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import { UndoManager } from "../_kit/undo";
import Dates from "./dates.vue";
import * as styles from "./styles";

const FEATURES = [drag(), linking()] as const;

// Undo and redo, as app code (`_kit/undo.ts`): every commit that changes the tasks or the links is
// a step; undo and redo put the state back with one `batch`. A drag is one step (its drop runs one
// command). The buttons, and Ctrl+Z and Ctrl+Shift+Z (Cmd on a Mac), go back and forth.
// The namespace typed by the registry and the features: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types, typeof FEATURES>();
const model = createGanttModel<Types, typeof FEATURES>(launchPlan(), {
    now,
    features: FEATURES,
});
const undo = new UndoManager(model);
useThemeRowHeight(model);

// the history, kept in step with the manager's snapshot
const history = shallowRef(undo.getSnapshot());
const stop = undo.subscribe(() => {
    history.value = undo.getSnapshot();
});
const last = computed(() => history.value.undoSteps.at(-1));

const onKey = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z")
        return;
    event.preventDefault();
    if (event.shiftKey) undo.redo();
    else undo.undo();
};
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
    window.removeEventListener("keydown", onKey);
    stop();
    undo.dispose();
});
</script>

<template>
    <div :class="styles.page">
        <div :class="styles.toolbar">
            <p role="status" :class="styles.title">{{ last ? `Last step: ${last.command}` : "Drag, resize or link a task." }}</p>
            <button type="button" :class="styles.button" :disabled="!history.canUndo" @click="undo.undo()">
                <Undo2 :class="styles.icon" />Undo</button>
            <button type="button" :class="styles.button" :disabled="!history.canRedo" @click="undo.redo()">
                <Redo2 :class="styles.icon" />Redo</button>
        </div>
        <Gantt.Root :model="model" :columns="2" aria-label="Website launch" :class="styles.root">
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
                            <template v-else>
                                <Gantt.Progress :class="styles.progress" />
                                <ResizeHandle edge="end" :class="styles.resizeHandle" />
                                <LinkHandle end="finish" :class="styles.linkHandle" />
                            </template>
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
                                id="undo-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#undo-arrow)" />
                </template>
            </Gantt.Links>
            <LinkPreview :class="styles.link" />
        </Gantt.Root>
    </div>
</template>
