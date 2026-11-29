<script setup lang="ts">
import type { GanttModel, GanttTask } from "@fragiola/gantt-vue";
import { onMounted, ref } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { Input } from "#/components/atoms/fields";
import { Dialog } from "#/components/ui/dialog";
import { Field } from "#/components/ui/field";
import type { Types } from "../_kit/data";
import { dayAfter, dayBefore, nameOf } from "../_kit/format";
import * as styles from "./styles";

// The editor's form, for one task: its fields start from the task, and Save runs one `batch`.
const props = defineProps<{
    model: GanttModel<Types>;
    task: GanttTask<Types>;
}>();
const emit = defineEmits<{ close: [] }>();

const name = ref(nameOf(props.task));
const start = ref(props.task.start?.slice(0, 10) ?? "");
const finish = ref(props.task.end ? dayBefore(props.task.end) : "");
const progress = ref(String(Math.round((props.task.progress ?? 0) * 100)));
const error = ref("");
const dated = props.task.type !== "summary";
const ranged = props.task.type === "task";

// the name field takes the focus as the dialog opens (React's `autoFocus`): the dialog keeps a
// focus already inside it
const nameInput = ref<{ $el: HTMLInputElement } | null>(null);
onMounted(() => nameInput.value?.$el.focus());

const submit = () => {
    const { model, task } = props;
    const fields = ranged
        ? {
              start: start.value,
              end: dayAfter(finish.value),
              progress: Math.min(1, Math.max(0, Number(progress.value) / 100)),
          }
        : dated
          ? { start: start.value }
          : {};
    const result = model.run("batch", {
        commands: [
            {
                command: "task.set-data",
                payload: {
                    taskId: task.id,
                    data: {
                        ...task.data,
                        name: name.value.trim() || nameOf(task),
                    },
                },
            },
            ...(dated
                ? [
                      {
                          command: "task.update",
                          payload: { taskId: task.id, fields },
                      },
                  ]
                : []),
        ],
    });
    if (result.ok) emit("close");
    else error.value = "The finish must be on or after the start.";
};
</script>

<template>
    <form :class="styles.form" @submit.prevent="submit">
        <Dialog.Header>
            <Dialog.Title>Edit task</Dialog.Title>
            <Dialog.Description>{{ nameOf(task) }}</Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>
            <Field.Root>
                <Field.Label>Name</Field.Label>
                <Field.Row>
                    <Field.Body>
                        <Input ref="nameInput" v-model="name" />
                    </Field.Body>
                </Field.Row>
            </Field.Root>
            <Field.Root v-if="dated">
                <Field.Label>{{ ranged ? "Start" : "Date" }}</Field.Label>
                <Field.Row>
                    <Field.Body>
                        <Input v-model="start" type="date" required />
                    </Field.Body>
                </Field.Row>
            </Field.Root>
            <template v-if="ranged">
                <Field.Root>
                    <Field.Label>Finish</Field.Label>
                    <Field.Row>
                        <Field.Body>
                            <Input v-model="finish" type="date" required />
                        </Field.Body>
                    </Field.Row>
                </Field.Root>
                <Field.Root>
                    <Field.Label>Progress (%)</Field.Label>
                    <Field.Row>
                        <Field.Body>
                            <Input v-model="progress" type="number" :min="0" :max="100" />
                        </Field.Body>
                    </Field.Row>
                </Field.Root>
            </template>
            <p v-if="error" role="alert" :class="styles.error">{{ error }}</p>
        </Dialog.Body>
        <Dialog.Footer>
            <Dialog.Close as-child>
                <Clickable.Button variant="outline">Cancel</Clickable.Button>
            </Dialog.Close>
            <Clickable.Button type="submit" :class="styles.primary">Save</Clickable.Button>
        </Dialog.Footer>
    </form>
</template>
