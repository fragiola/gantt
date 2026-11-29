<script setup lang="ts">
import { type GanttTask, useGantt } from "@fragiola/gantt-vue";
import { computed } from "vue";
import type { Types } from "../_kit/data";
import { dayAfter, dayBefore, nameOf } from "../_kit/format";
import SpanText from "./span-text.vue";
import * as styles from "./styles";

// A date field of a task: its start, or its inclusive finish.
const props = defineProps<{
    task: GanttTask<Types>;
    edge: "start" | "finish";
}>();
const { model } = useGantt<Types>();
const derived = computed(
    () =>
        props.task.type === "summary" ||
        (props.edge === "finish" && props.task.type !== "task"),
);
const value = computed(() =>
    props.edge === "start"
        ? (props.task.start ?? "").slice(0, 10)
        : dayBefore(props.task.end ?? ""),
);
const min = computed(() =>
    props.edge === "finish" ? (props.task.start ?? "").slice(0, 10) : undefined,
);
// React's onChange is the DOM's input event
function onChange(event: Event) {
    const day = (event.target as HTMLInputElement).value;
    if (!day) return;
    model.run("task.update", {
        taskId: props.task.id,
        fields:
            props.edge === "start" ? { start: day } : { end: dayAfter(day) },
    });
}
</script>

<template>
    <SpanText v-if="derived" :task-id="task.id" :edge="edge" />
    <input
        v-else
        type="date"
        :aria-label="`${nameOf(task)} ${edge}`"
        :class="styles.dateInput"
        :value="value"
        :min="min"
        @input="onChange"
    />
</template>
