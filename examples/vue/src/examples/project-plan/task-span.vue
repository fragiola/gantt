<script setup lang="ts">
import { useGanttValue } from "@fragiola/gantt-vue";
import { spanDays, spanStart } from "../_kit/format";

// A task's start and length: its own, or a summary's derived span (read from the model).
const props = defineProps<{ taskId: string; part: "start" | "length" }>();
const span = useGanttValue((model) =>
    model.get("task-span-by", { taskId: props.taskId }),
);
</script>

<template>{{ part === "start" ? spanStart(span) : spanDays(span) }}</template>
