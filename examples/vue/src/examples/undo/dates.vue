<script setup lang="ts">
import { useGanttValue } from "@fragiola/gantt-vue";
import { spanText } from "../_kit/format";

// A task's dates, read from the model: a summary's follow its children.
const props = defineProps<{ taskId: string }>();
const span = useGanttValue((model) =>
    model.get("task-span-by", { taskId: props.taskId }),
);
</script>

<template>{{ spanText(span) }}</template>
