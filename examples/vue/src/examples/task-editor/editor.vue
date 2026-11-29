<script setup lang="ts">
import type { GanttModel, GanttTask } from "@fragiola/gantt-vue";
import { Dialog } from "#/components/ui/dialog";
import type { Types } from "../_kit/data";
import EditorForm from "./editor-form.vue";

// The task editor: a dialog of the app's (the package ships none), opened by a click on a task.
// Saving runs one `batch` (its name with `task.set-data`, its dates and progress with
// `task.update`): one step, refused as a whole when a date is wrong (the end before the start).
// The finish is shown inclusive (the task's last day); the document's end is the day after.
defineProps<{
    model: GanttModel<Types>;
    task: GanttTask<Types> | undefined;
}>();
const emit = defineEmits<{ close: [] }>();
const onOpenChange = (open: boolean) => {
    if (!open) emit("close");
};
</script>

<template>
    <Dialog.Root :open="task !== undefined" @update:open="onOpenChange">
        <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Content>
                <!-- a new form for each task: its fields start from that task -->
                <EditorForm v-if="task" :key="task.id" :model="model" :task="task" @close="emit('close')" />
            </Dialog.Content>
        </Dialog.Portal>
    </Dialog.Root>
</template>
