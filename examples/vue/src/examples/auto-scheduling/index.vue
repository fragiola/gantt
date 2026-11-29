<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { criticalPath } from "@fragiola/gantt-vue/critical-path";
import { drag } from "@fragiola/gantt-vue/drag";
import { scheduling } from "@fragiola/gantt-vue/scheduling";
import { ChevronRight } from "@lucide/vue";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import Slack from "./slack.vue";
import * as styles from "./styles";

const FEATURES = [scheduling(), criticalPath(), drag()] as const;

// Auto-scheduling (`scheduling()`) and the critical path (`criticalPath()`): every task starts as
// soon as its links allow (with a link's `lag`), and after each command only the moved task's
// successors are rescheduled, in the same step. Drag the first task later: everything after it is
// pushed. The critical path (the tasks with no slack: delaying one delays the end) carries
// `data-critical`, drawn red; the slack column says how much the others can slip.
function document() {
    return {
        version: 1 as const,
        tasks: [
            task("spec", "Specification", "2026-12-01", "2026-12-04"),
            task("backend", "Back end", "2026-12-04", "2026-12-11"),
            task("frontend", "Front end", "2026-12-04", "2026-12-09"),
            task("content", "Content", "2026-12-04", "2026-12-07"),
            task("integrate", "Integration", "2026-12-11", "2026-12-15"),
            task("review", "Review", "2026-12-15", "2026-12-17"),
            milestone("release", "Release", "2026-12-17"),
        ],
        links: [
            linkOf("spec", "backend"),
            linkOf("spec", "frontend"),
            linkOf("spec", "content"),
            linkOf("backend", "integrate"),
            linkOf("frontend", "integrate"),
            linkOf("content", "review", "finish-to-start", { lag: 1440 }),
            linkOf("integrate", "review"),
            linkOf("review", "release"),
        ],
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
        <Gantt.Root :model="model" :columns="2" aria-label="Release schedule" :class="styles.root">
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <template v-if="index === 0">
                            <div role="columnheader" :class="styles.listHeader">Task</div>
                            <div role="columnheader" :class="styles.columnHeader" :style="styles.column(1)">Dates · slack</div>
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
                        <Slack :task-id="task.id" />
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
                                id="auto-scheduling-arrow"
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
                    <Gantt.Link :link-id="linkId" marker-end="url(#auto-scheduling-arrow)">
                        <template #render="{ props, state }">
                            <path v-bind="props" :class="styles.criticalLink(state)" />
                        </template>
                    </Gantt.Link>
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
