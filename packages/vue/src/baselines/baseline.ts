// `Baseline` (D21): a task's baseline in its timeline cell (a sibling of its `Gantt.Bar`), at the
// baseline's `inset-inline-start` and `inline-size`. Nothing for a task without a baseline.

import { useSlice } from "../composables/use-gantt-value";
import { useGanttContext, useRowContext } from "../context";
import { px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export interface BaselineState {
    /** the baseline's geometry in the timeline cell */
    inlineStart: number;
    width: number;
}

export type BaselineProps = PrimitiveProps;

export interface BaselineSlots extends RenderSlot<BaselineState> {
    default?: SlotFunction<BaselineState>;
}

/** A task's baseline (inside `Gantt.TimelineCell`). */
export const Baseline: GanttComponent<BaselineProps, BaselineSlots> =
    definePrimitive<BaselineProps, BaselineSlots>(
        "Baseline",
        ["as"],
        (props, context) => {
            const gantt = useGanttContext("Baseline");
            const row = useRowContext("Baseline");
            const bar = useSlice(
                gantt,
                () =>
                    gantt.model.get("baseline-bar-by", {
                        taskId: row.value.row.taskId,
                    }),
                "model",
            );
            return () => {
                const at = bar.value;
                if (!at) return null;
                return renderPart(
                    { tag: "div", as: props.as, context },
                    { inlineStart: at.inlineStart, width: at.width },
                    {
                        "data-gantt-part": "baseline",
                        "data-task-id": row.value.row.taskId,
                        "aria-hidden": "true",
                        style: {
                            position: "absolute",
                            insetInlineStart: px(at.inlineStart),
                            inlineSize: px(at.width),
                        },
                    },
                );
            };
        },
    );
