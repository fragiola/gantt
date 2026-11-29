<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { DropIndicator, reorder } from "@fragiola/gantt-vue/reorder";
import { ChevronRight, GripVertical } from "@lucide/vue";
import {
    DECEMBER,
    link as linkOf,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [reorder()] as const;

// Reorder and indent (`reorder()`): drag a row by its list cell to another place (`DropIndicator`
// shows where: before, after, or inside a summary), or, on a focused row, Alt+Up and Alt+Down move
// it among its siblings, Alt+Right indents it under the summary before it and Alt+Left outdents
// it. The whole branch moves, and a move into its own descendants is refused. The list and the
// timeline are one row each, so they never drift apart.
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("backlog", "Backlog"),
            task("audit", "Audit", "2026-12-01", "2026-12-03", {
                parentId: "backlog",
            }),
            task("specs", "Write specs", "2026-12-03", "2026-12-07", {
                parentId: "backlog",
            }),
            summary("sprint", "Sprint 1"),
            task("login", "Login page", "2026-12-07", "2026-12-10", {
                parentId: "sprint",
            }),
            task("search", "Search", "2026-12-08", "2026-12-12", {
                parentId: "sprint",
            }),
            task("billing", "Billing", "2026-12-10", "2026-12-15"),
            task("reports", "Reports", "2026-12-14", "2026-12-18"),
            task("polish", "Polish", "2026-12-17", "2026-12-21"),
        ],
        links: [linkOf("specs", "login"), linkOf("billing", "reports")],
        settings: { range: DECEMBER, cellWidth: 40 },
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
        <p :class="styles.status">Drag a row by its name, or press Alt with the arrows on a focused row.</p>
        <Gantt.Root :model="model" aria-label="Team backlog" :class="styles.root">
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
                        <GripVertical aria-hidden="true" :class="styles.grip" />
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
                                id="reorder-and-indent-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#reorder-and-indent-arrow)" />
                </template>
            </Gantt.Links>
            <!-- where a dragged row would land -->
            <DropIndicator>
                <template #render="{ props, state }">
                    <div v-bind="props" :class="styles.dropIndicator(state)" />
                </template>
            </DropIndicator>
        </Gantt.Root>
    </div>
</template>
