<script setup lang="ts">
// Type fixtures (checked by `vue-tsc`, never run), as packages/react's: `typedGantt<T, F>()` types
// the tasks a slot receives by the registry, and the root's `v-model:selected` compiles only with
// `selection()`; the composables and the gantt ref are typed by the model's features.
// `@vue-expect-error` / `@ts-expect-error` mark what must not compile.
import { ref } from "vue";
import {
    createGanttModel,
    type GanttTypes,
    typedGantt,
    useGantt,
    useGanttRef,
} from "../../src";
import { drag } from "../../src/drag";
import { selection } from "../../src/selection";

interface Types extends GanttTypes {
    readonly kinds: { design: { owner: string }; build: { team: number } };
}

const features = [selection(), drag()] as const;
const model = createGanttModel<Types, typeof features>(
    { version: 1, tasks: [] },
    { features },
);
const bare = createGanttModel<Types>({ version: 1, tasks: [] });

const Gantt = typedGantt<Types, typeof features>();
const Bare = typedGantt<Types>();

const gantt = useGanttRef<Types, typeof features>();
void gantt.value?.engine.get("drag-preview");
void gantt.value?.model.get("selected-task-ids");
const without = useGanttRef<Types>();
// @ts-expect-error the drag feature is not installed
void without.value?.engine.get("drag-preview");

function inside() {
    const { model: m } = useGantt<Types>();
    // @ts-expect-error the selection feature is not installed
    void m.get("selected-task-ids");
}
void inside;

const selected = ref<readonly string[]>([]);
function onSelected(ids: readonly string[]) {
    void ids.length;
}
</script>

<template>
    <Gantt.Root
        :model="model"
        :gantt-ref="gantt"
        v-model:selected="selected"
        @selected-change="onSelected"
        @task-click="(event) => void event.taskId"
    >
        <Gantt.Rows v-slot="{ task }">
            <Gantt.Row>
                <span v-if="task.kind === 'design'">{{ task.data?.owner }}</span>
                <span v-if="task.kind === 'build'">{{ task.data?.team.toFixed() }}</span>
                <span v-if="task.kind === 'design'">
                    <!-- @vue-expect-error a design task's data has no team -->
                    {{ task.data?.team }}
                </span>
            </Gantt.Row>
        </Gantt.Rows>
    </Gantt.Root>
    <!-- @vue-expect-error `selected` needs selection() -->
    <Bare.Root :model="bare" :selected="['a']" />
    <!-- @vue-expect-error `update:selected` needs selection() -->
    <Bare.Root :model="bare" @update:selected="onSelected" />
    <Bare.Root :model="bare" @task-click="(event) => void event.taskId" />
</template>
