<script setup lang="ts">
import { useGanttValue } from "@fragiola/gantt-vue";
import { spanText } from "../_kit/format";

// A task's dates and its working days, read from the model.
const props = defineProps<{ taskId: string }>();
const text = useGanttValue((model) => {
    const span = model.get("task-span-by", { taskId: props.taskId });
    const minutes =
        model.get("task-duration-by", { taskId: props.taskId }) ?? 0;
    const days = Math.round(minutes / 1440);
    return minutes > 0
        ? `${spanText(span)} · ${days} ${days === 1 ? "day" : "days"}`
        : spanText(span);
});
</script>

<template>{{ text }}</template>
