<script setup lang="ts">
import type { GanttModel } from "@fragiola/gantt-vue";
import { Trash2 } from "@lucide/vue";
import { onBeforeUnmount, ref, watch } from "vue";
import type { Types } from "../_kit/data";
import { nameOf } from "../_kit/format";
import { useModelValue } from "../_kit/model";
import * as styles from "./styles";

// The selected link and its delete button.
const props = defineProps<{
    model: GanttModel<Types>;
    linkId: string | null;
}>();
const emit = defineEmits<{ done: [] }>();

// the link's ends, read again after every commit (empty once it is removed)
const endsOf = (m: GanttModel<Types>, linkId: string | null) => {
    const one = linkId ? m.get("link-by", { id: linkId }) : undefined;
    return one
        ? `${nameOf(m.get("task-by", { id: one.fromTaskId }))} to ${nameOf(m.get("task-by", { id: one.toTaskId }))}`
        : "";
};
const committed = useModelValue(props.model, (m) => endsOf(m, props.linkId));
const text = ref(endsOf(props.model, props.linkId));
watch([committed, () => props.linkId], () => {
    text.value = endsOf(props.model, props.linkId);
});

const button = ref<HTMLButtonElement | null>(null);
const remove = () => {
    if (props.linkId) props.model.run("link.remove", { linkId: props.linkId });
    emit("done");
};

// a selected link's button takes the focus, and Delete removes the link
const onKey = (event: KeyboardEvent) => {
    if (event.key === "Delete" && props.linkId) {
        props.model.run("link.remove", { linkId: props.linkId });
        emit("done");
    }
};
watch(
    text,
    (value, _old, onCleanup) => {
        if (!value) return;
        window.addEventListener("keydown", onKey);
        onCleanup(() => window.removeEventListener("keydown", onKey));
        // `flush: "post"`: once the DOM is patched, the button is there
        button.value?.focus();
    },
    { immediate: true, flush: "post" },
);
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
    <div :class="styles.toolbar">
        <p role="status" :class="styles.title">{{ text ? `Link from ${text}` : "Click a link to select it." }}</p>
        <button
            v-if="text"
            ref="button"
            type="button"
            :aria-label="`Delete link from ${text}`"
            :class="styles.button"
            @click="remove"
        >
            <Trash2 :class="styles.icon" />Delete link
        </button>
    </div>
</template>
