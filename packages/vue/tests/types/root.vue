<script setup lang="ts">
// Type fixtures (checked by `vue-tsc`, never run): the plain `Gantt.Root` infers its features from
// its `model`, `features` or `gantt-ref`, as React's `Root` does from its props, with no
// `typedGantt`. `@vue-expect-error` marks what must not compile. A render function's `h()` cannot
// infer a generic component's types (React's `createElement(Gantt.Root)` neither): it takes
// `typedGantt<T, F>().Root`.
import { h, ref } from "vue";
import {
    type AnyTypes,
    createGanttModel,
    Gantt,
    typedGantt,
    useGanttRef,
} from "../../src";
import { drag } from "../../src/drag";
import { selection } from "../../src/selection";

const features = [selection(), drag()] as const;
const model = createGanttModel({ version: 1, tasks: [] }, { features });
const bare = createGanttModel({ version: 1, tasks: [] });
const gantt = useGanttRef<AnyTypes, typeof features>();

const selected = ref<readonly string[]>([]);
void h(typedGantt<AnyTypes, typeof features>().Root, { model, selected: [] });
function onSelected(ids: readonly string[]) {
    void ids.length;
}
</script>

<template>
    <Gantt.Root
        :model="model"
        v-model:selected="selected"
        @selected-change="onSelected"
        @task-click="(event) => void event.taskId"
        aria-label="Plan"
    />
    <Gantt.Root :features="features" :default-document="{ version: 1, tasks: [] }" v-model:selected="selected" />
    <Gantt.Root :gantt-ref="gantt" :features="features" :selected="['a']" />
    <Gantt.Root :features="[selection()]" :selected="['a']" />
    <Gantt.Root :model="bare" @task-click="(event) => void event.taskId" />
    <Gantt.Root :model="bare" v-slot="{ readonly, rtl }">
        {{ readonly && rtl }}
    </Gantt.Root>
    <Gantt.Root :model="bare" v-slot="state">
        <!-- @vue-expect-error the root's state has no `selected` -->
        {{ state.selected }}
    </Gantt.Root>
    <!-- @vue-expect-error `v-model:selected` needs selection() -->
    <Gantt.Root :model="bare" v-model:selected="selected" />
    <!-- @vue-expect-error `selected` needs selection() -->
    <Gantt.Root :model="bare" :selected="['a']" />
    <!-- @vue-expect-error `update:selected` needs selection() -->
    <Gantt.Root :model="bare" @update:selected="onSelected" />
    <!-- @vue-expect-error `selected` needs selection() among the features -->
    <Gantt.Root :features="[drag()]" :selected="['a']" />
</template>
