<script setup lang="ts">
import type { GanttFeatures, GanttModel } from "@fragiola/gantt-vue";
import type { Types } from "../_kit/data";
import { nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import * as styles from "./styles";

// The links, in words.
const props = defineProps<{ model: GanttModel<Types, GanttFeatures> }>();
const text = useModelValue(props.model, (m) =>
    m.state.links
        .map(
            (one) =>
                `${nameOf(m.get("task-by", { id: one.fromTaskId }))} → ${nameOf(m.get("task-by", { id: one.toTaskId }))}`,
        )
        .join(", "),
);
</script>

<template>
    <p role="status" :class="styles.status">{{ `Links: ${text}` }}</p>
</template>
