<script setup lang="ts">
import { createGanttModel, typedGantt } from "@fragiola/gantt-vue";
import { drag } from "@fragiola/gantt-vue/drag";
import { ChevronRight } from "@lucide/vue";
import {
    DECEMBER,
    link as linkOf,
    milestone,
    now,
    summary,
    type Types,
    task,
} from "../_kit/data";
import { labelOf, nameOf } from "../_kit/format";
import { useThemeRowHeight } from "../_kit/theme";
import * as styles from "./styles";

const FEATURES = [drag()] as const;

// Right to left: the page is `dir="rtl"`, so time runs from the right (a Gantt's time axis is
// reading order). Bars and cells use logical properties (`inset-inline-start`), the list sticks to
// the inline start (the right), the links' layer is mirrored by the engine, and a grabbed bar's
// arrow keys follow the reading order: Left moves it later. The scale's labels are Arabic `Intl`
// parts (`settings.locale`).
function document() {
    return {
        version: 1 as const,
        tasks: [
            summary("plan", "التخطيط"),
            task("design", "التصميم", "2026-12-01", "2026-12-04", {
                parentId: "plan",
                progress: 1,
            }),
            task("content", "المحتوى", "2026-12-03", "2026-12-08", {
                parentId: "plan",
                progress: 0.5,
            }),
            task("build", "البناء", "2026-12-08", "2026-12-12", {
                progress: 0.2,
            }),
            milestone("launch", "الإطلاق", "2026-12-14"),
        ],
        links: [
            linkOf("design", "content", "start-to-start"),
            linkOf("content", "build"),
            linkOf("build", "launch"),
        ],
        settings: { range: DECEMBER, cellWidth: 40, locale: "ar-EG" },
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
    <div dir="rtl" lang="ar" :class="styles.page">
        <Gantt.Root :model="model" aria-label="خطة الإطلاق" :class="styles.root">
            <Gantt.Scale :class="styles.scale" v-slot="{ index }">
                <Gantt.ScaleRow :index="index" :class="styles.scaleRow">
                    <!-- the top scale row starts with the list's column headers; the lower rows keep
                         the list's place, with no header of their own -->
                    <template #start>
                        <div v-if="index === 0" role="columnheader" :class="styles.listHeader">المهمة</div>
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
                                id="rtl-arrow"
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
                    <Gantt.Link :link-id="linkId" :class="styles.link" marker-end="url(#rtl-arrow)" />
                </template>
            </Gantt.Links>
        </Gantt.Root>
    </div>
</template>
