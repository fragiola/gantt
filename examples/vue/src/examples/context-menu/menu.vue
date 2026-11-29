<script lang="ts">
/** Where the menu opens and for which task. */
export interface MenuAt {
    readonly taskId: string;
    readonly x: number;
    readonly y: number;
    /** the element focus goes back to on close */
    readonly from: HTMLElement | null;
}

/** An item: its label and the commands it runs (asked to `model.can` first). */
export interface MenuItem {
    readonly label: string;
    readonly commands: (
        taskId: string,
    ) => { command: string; payload: unknown }[];
}
</script>

<script setup lang="ts">
import type { GanttModel } from "@fragiola/gantt-vue";
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import type { Types } from "../_kit/data";
import * as styles from "./styles";

// A context menu, as app code: a list of the app's actions at the pointer (or at the focused cell),
// each run through the model and disabled when the model would refuse it. The ARIA menu pattern:
// focus on the first item, Up and Down between them, Escape (or a click outside) closes it and puts
// the focus back where it was.
const props = defineProps<{
    model: GanttModel<Types>;
    at: MenuAt | null;
    items: readonly MenuItem[];
}>();
const emit = defineEmits<{ close: [] }>();
const menu = ref<HTMLDivElement | null>(null);

const away = (event: PointerEvent) => {
    if (!menu.value?.contains(event.target as Node)) emit("close");
};
watch(
    () => props.at,
    async (at, _previous, onCleanup) => {
        if (!at) return;
        document.addEventListener("pointerdown", away);
        onCleanup(() => document.removeEventListener("pointerdown", away));
        await nextTick();
        menu.value
            ?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")
            ?.focus();
    },
);
onBeforeUnmount(() => document.removeEventListener("pointerdown", away));

/** an item's commands for the task, and whether the model would run them */
const entriesOf = (at: MenuAt) =>
    props.items.map((item) => {
        const commands = item.commands(at.taskId);
        return {
            label: item.label,
            commands,
            can: props.model.can("batch", { commands }),
        };
    });

function close() {
    const from = props.at?.from;
    emit("close");
    from?.focus();
}

function run(commands: { command: string; payload: unknown }[]) {
    props.model.run("batch", { commands });
    close();
}

function onKeydown(event: KeyboardEvent) {
    const all = [
        ...(menu.value?.querySelectorAll<HTMLElement>(
            "[role=menuitem]:not(:disabled)",
        ) ?? []),
    ];
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") all[(i + 1) % all.length]?.focus();
    else if (event.key === "ArrowUp")
        all[(i - 1 + all.length) % all.length]?.focus();
    else return;
    event.preventDefault();
}
</script>

<template>
    <div
        v-if="at"
        ref="menu"
        role="menu"
        aria-label="Task actions"
        :class="styles.menu"
        :style="{ insetInlineStart: `${at.x}px`, insetBlockStart: `${at.y}px` }"
        @keydown="onKeydown"
    >
        <button
            v-for="item in entriesOf(at)"
            :key="item.label"
            type="button"
            role="menuitem"
            tabindex="-1"
            :disabled="!item.can"
            :class="styles.menuItem"
            @click="run(item.commands)"
        >{{ item.label }}</button>
    </div>
</template>
