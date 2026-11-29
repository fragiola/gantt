<script setup lang="ts">
import {
    createGanttModel,
    type EngineEvent,
    typedGantt,
} from "@fragiola/gantt-vue";
import {
    DragPreview,
    drag,
    ProgressHandle,
    ResizeHandle,
} from "@fragiola/gantt-vue/drag";
import { ChevronRight } from "@lucide/vue";
import { onBeforeUnmount, ref, watch } from "vue";
import { launchPlan, now, type Types } from "../_kit/data";
import {
    dayBefore,
    dayText,
    labelOf,
    nameOf,
    percent,
    spanText,
} from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";
import TaskDates from "./task-dates.vue";

const FEATURES = [drag()] as const;

// Drag, resize and progress (`drag()`): drag a bar to move it, a resize handle to move one of its
// ends, the progress handle to set how much is done. While it moves the model is not changed: the
// bar, its links and its summary follow the engine's preview, `DragPreview` shows the candidate
// dates over it, and the drop runs one command. By keyboard, Space on a bar's timeline cell grabs
// it, the arrows move it a day (Shift+arrows its end, Alt+Shift+arrows its start), Enter drops and
// Escape cancels; what happened is announced through the status line.
// The namespace typed by the registry and the features: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types, typeof FEATURES>();
const model = createGanttModel<Types, typeof FEATURES>(launchPlan(), {
    now,
    features: FEATURES,
});
useThemeRowHeight(model);

/** The engine's last announcement in words. */
const announcement = ref("");
/** The last change in words, for everyone (a screen reader reads a status). */
const text = ref("");
watch(announcement, (value) => {
    text.value = value;
});
onBeforeUnmount(
    model.subscribe((event) => {
        const { taskId } = event.payload as { taskId?: string };
        const task = model.get("task-by", { id: taskId ?? "" });
        if (!task) return;
        if (event.command === "task.set-progress")
            text.value = `${nameOf(task)} is ${percent(task.progress)} done.`;
        else if (
            event.command === "task.move" ||
            event.command === "task.resize"
        )
            text.value = `${nameOf(task)}: ${spanText(model.get("task-span-by", { taskId: task.id }))}`;
    }),
);

function onAnnounce(event: Extract<EngineEvent, { type: "announce" }>) {
    const task = model.get("task-by", { id: event.taskId ?? "" });
    announcement.value =
        event.kind === "grab"
            ? `Grabbed ${nameOf(task)}. Arrows move it, Enter drops it, Escape cancels.`
            : event.kind === "move"
              ? `${nameOf(task)}: ${dayText(event.start)} – ${dayText(event.end && dayBefore(event.end))}`
              : event.kind === "cancel"
                ? `Cancelled. ${nameOf(task)} did not move.`
                : "";
}
</script>

<template>
    <div :class="styles.page">
        <p role="status" :class="styles.status">{{ text }}</p>
        <Gantt.Root
            :model="model"
            :columns="2"
            aria-label="Website launch"
            :class="styles.root"
            @announce="onAnnounce"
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
                        <TaskDates :task-id="task.id" />
                    </Gantt.Cell>
                    <Gantt.TimelineCell :class="styles.timeline" :aria-label="nameOf(task)">
                        <Gantt.Bar>
                            <template #render="{ props, state, children }">
                                <div v-bind="props" :class="styles.bar(state)"><component :is="children" /></div>
                            </template>
                            <span v-if="task.type === 'milestone'" :class="styles.diamond" />
                            <template v-else-if="task.type === 'task'">
                                <Gantt.Progress :class="styles.progress">
                                    <ProgressHandle :class="styles.progressHandle" />
                                </Gantt.Progress>
                                <ResizeHandle edge="start" :class="styles.resizeHandle" />
                                <ResizeHandle edge="end" :class="styles.resizeHandle" />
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
                                id="drag-resize-progress-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#drag-resize-progress-arrow)" />
                </template>
            </Gantt.Links>
            <!-- the candidate dates over the dragged bar -->
            <DragPreview>
                <template #render="{ props, state, children }">
                    <div v-bind="props" :class="styles.preview(state)"><component :is="children" /></div>
                </template>
                <template #default="{ preview }">
                    <span :class="styles.previewLabel">{{
                        preview.mode === "progress"
                            ? percent(preview.progress)
                            : `${dayText(preview.start)} – ${dayText(preview.end && dayBefore(preview.end))}`
                    }}</span>
                </template>
            </DragPreview>
        </Gantt.Root>
    </div>
</template>
