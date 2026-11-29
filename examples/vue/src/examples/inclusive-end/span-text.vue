<script setup lang="ts">
import { useGanttValue } from "@fragiola/gantt-vue";
import { spanText } from "../_kit/format";

// A summary's derived start or finish, as text.
const props = defineProps<{ taskId: string; edge: "start" | "finish" }>();
const text = useGanttValue((model) => {
    const span = model.get("task-span-by", { taskId: props.taskId });
    if (!span) return "";
    return spanText(
        props.edge === "start"
            ? { start: span.start, end: span.start }
            : { start: span.end - 86_400_000, end: span.end - 86_400_000 },
    );
});
</script>

<template>{{ text }}</template>
