<script setup lang="ts">
import { useGanttValue } from "@fragiola/gantt-vue";
import { spanText } from "../_kit/format";

// A task's dates and its slack (critical: none), read from the model.
const props = defineProps<{ taskId: string }>();
const text = useGanttValue((model) => {
    const span = model.get("task-span-by", { taskId: props.taskId });
    const slack = model.get("task-slack-by", { taskId: props.taskId });
    const days = Math.round((slack ?? 0) / 1440);
    return `${spanText(span)} · ${
        slack === undefined ? "" : days <= 0 ? "critical" : `${days}d slack`
    }`;
});
</script>

<template>{{ text }}</template>
