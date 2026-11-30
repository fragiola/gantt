// `Gantt.Toggle`: expands or collapses its row's summary by pointer. Hidden from assistive
// technology and never focused: the keyboard expands and collapses from the row's cells (Right and
// Left, D12), and the row's `aria-expanded` tells the state.
import { computed } from "vue";
import { useSlice } from "../composables/use-gantt-value";
import { useGanttContext, useRowContext } from "../context";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface ToggleState {
    /** the row is a summary with children */
    expandable: boolean;
    expanded: boolean;
}

export type ToggleProps = PrimitiveProps;

export interface ToggleSlots extends RenderSlot<ToggleState> {
    /** its content (your chevron), with its state */
    default?: SlotFunction<ToggleState>;
}

/** A row's expand toggle (a `span`; on a row that cannot expand it does nothing). */
export const Toggle: GanttComponent<ToggleProps, ToggleSlots> = definePrimitive<
    ToggleProps,
    ToggleSlots
>("Toggle", ["as"], (props, context) => {
    const gantt = useGanttContext("Toggle");
    const { model } = gantt;
    const row = useRowContext("Toggle");
    const expanded = useSlice(
        gantt,
        () => model.is("task-expanded", { taskId: row.value.row.taskId }),
        "model",
    );
    const state = computed(() => ({
        expandable: row.value.row.expandable,
        expanded: expanded.value,
    }));
    const onClick = () => {
        const { taskId, expandable } = row.value.row;
        if (expandable) {
            model.run("task.set-expanded", {
                taskId,
                expanded: !expanded.value,
            });
        }
    };
    return () => {
        const { expandable, expanded: open } = state.value;
        return renderPart({ tag: "span", as: props.as, context }, state.value, {
            "data-gantt-part": "toggle",
            "aria-hidden": "true",
            ...(expandable ? {} : { "data-disabled": "" }),
            ...(expandable && open ? { "data-expanded": "" } : {}),
            onClick,
        });
    };
});
