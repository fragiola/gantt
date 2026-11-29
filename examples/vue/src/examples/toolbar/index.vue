<script setup lang="ts">
import { createGanttModel, typedGantt, useGanttRef } from "@fragiola/gantt-vue";
import { reorder } from "@fragiola/gantt-vue/reorder";
import { selection } from "@fragiola/gantt-vue/selection";
import { zoom } from "@fragiola/gantt-vue/zoom";
import {
    ChevronRight,
    ChevronsDownUp,
    ChevronsUpDown,
    IndentDecrease,
    IndentIncrease,
    Plus,
    Trash2,
    ZoomIn,
    ZoomOut,
} from "@lucide/vue";
import { computed } from "vue";
import { launchPlan, now, type Types } from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [
    selection({ mode: "single" }),
    reorder(),
    zoom({ level: 2 }),
] as const;

// A toolbar, as app code: buttons outside the chart that run commands on its model (add, delete,
// indent, outdent, expand and collapse every summary, zoom), each disabled when `model.can` says no,
// and the engine's `focus-task` to put the keyboard on a new task (a gantt ref reaches the engine
// from outside the root). The package ships no toolbar: the commands and their answers are its API.
// The namespace typed by the registry and the features: the slots' `task` is a task of `Types`.
const Gantt = typedGantt<Types, typeof FEATURES>();
const model = createGanttModel<Types, typeof FEATURES>(launchPlan(), {
    now,
    features: FEATURES,
});
useThemeRowHeight(model);
const gantt = useGanttRef<Types, typeof FEATURES>();

function add() {
    const selected = model.get("selected-task-ids")[0];
    const after = selected ? model.get("task-by", { id: selected }) : undefined;
    const parentId = after?.type === "summary" ? after.id : after?.parentId;
    const siblings = model.get(
        "children-by",
        parentId ? { taskId: parentId } : {},
    );
    const result = model.run("task.add", {
        task: {
            type: "task",
            start: "2026-12-08",
            end: "2026-12-10",
            kind: "item",
            data: { name: "New task" },
        },
        to: {
            ...(parentId ? { parentId } : {}),
            index:
                after && after.type !== "summary"
                    ? siblings.indexOf(after.id) + 1
                    : siblings.length,
        },
    });
    if (result.ok) {
        model.run("selection.set", { taskIds: [result.value.id] });
        gantt.value?.engine.run("focus-task", { taskId: result.value.id });
    }
}

/** Every summary expanded or collapsed: one batch. */
function expandAll(expanded: boolean) {
    model.run("batch", {
        commands: model.state.tasks
            .filter((task) => task.type === "summary")
            .map((task) => ({
                command: "task.set-expanded",
                payload: { taskId: task.id, expanded },
            })),
    });
}

// the toolbar's answers, each read again after every commit (a string, so it changes only when one does)
const selected = useModelValue(model, (m) => m.get("selected-task-ids")[0]);
const can = useModelValue(model, (m) => {
    const taskId = m.get("selected-task-ids")[0];
    return taskId
        ? [
              m.can("task.remove", { taskId }),
              m.can("task.indent", { taskId }),
              m.can("task.outdent", { taskId }),
          ].join()
        : "false,false,false";
});
const zoomed = useModelValue(model, (m) =>
    [m.can("zoom.in", {}), m.can("zoom.out", {})].join(),
);
const allowed = computed(() => {
    const [canRemove, canIndent, canOutdent] = can.value
        .split(",")
        .map((v) => v === "true");
    const [canIn, canOut] = zoomed.value.split(",").map((v) => v === "true");
    return { canRemove, canIndent, canOutdent, canIn, canOut };
});

function run(command: "task.remove" | "task.indent" | "task.outdent") {
    if (selected.value) model.run(command, { taskId: selected.value });
}
</script>

<template>
    <div :class="styles.page">
        <div role="toolbar" aria-label="Plan" :class="styles.toolbar">
            <button type="button" :class="styles.button" @click="add">
                <Plus :class="styles.icon" />Add task
            </button>
            <button type="button" :class="styles.button" :disabled="!allowed.canRemove" @click="run('task.remove')">
                <Trash2 :class="styles.icon" />Delete
            </button>
            <button
                type="button"
                aria-label="Indent"
                :class="styles.button"
                :disabled="!allowed.canIndent"
                @click="run('task.indent')"
            >
                <IndentIncrease :class="styles.icon" />
            </button>
            <button
                type="button"
                aria-label="Outdent"
                :class="styles.button"
                :disabled="!allowed.canOutdent"
                @click="run('task.outdent')"
            >
                <IndentDecrease :class="styles.icon" />
            </button>
            <button type="button" aria-label="Expand all" :class="styles.button" @click="expandAll(true)">
                <ChevronsUpDown :class="styles.icon" />
            </button>
            <button type="button" aria-label="Collapse all" :class="styles.button" @click="expandAll(false)">
                <ChevronsDownUp :class="styles.icon" />
            </button>
            <button
                type="button"
                aria-label="Zoom out"
                :class="styles.button"
                :disabled="!allowed.canOut"
                @click="model.run('zoom.out', {})"
            >
                <ZoomOut :class="styles.icon" />
            </button>
            <button
                type="button"
                aria-label="Zoom in"
                :class="styles.button"
                :disabled="!allowed.canIn"
                @click="model.run('zoom.in', {})"
            >
                <ZoomIn :class="styles.icon" />
            </button>
        </div>
        <Gantt.Root :model="model" :gantt-ref="gantt" aria-label="Website launch" :class="styles.root">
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
                                id="toolbar-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#toolbar-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
