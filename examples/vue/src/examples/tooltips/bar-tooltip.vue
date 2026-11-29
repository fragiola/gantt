<script setup lang="ts">
import { type GanttTask, useGanttValue } from "@fragiola/gantt-vue";
import { Tooltip } from "#/components/ui/tooltip";
import type { Types } from "../_kit/data";
import { nameOf, percent, spanText } from "../_kit/format";
import * as styles from "./styles";

// The bar's tooltip: its trigger covers the bar.
const props = defineProps<{ task: GanttTask<Types> }>();
const span = useGanttValue((model) =>
    model.get("task-span-by", { taskId: props.task.id }),
);
</script>

<template>
    <Tooltip.Root>
        <Tooltip.Trigger as-child><span :class="styles.trigger" /></Tooltip.Trigger>
        <Tooltip.Content :class="styles.tooltip">
            <strong>{{ nameOf(task) }}</strong>
            <span>{{ spanText(span) }}</span>
            <span v-if="task.type === 'task'">{{ `${percent(task.progress)} done` }}</span>
        </Tooltip.Content>
    </Tooltip.Root>
</template>
