// `Gantt.Progress`: a bar's progress, as an inline size of its percentage (the preview's while
// dragging the progress handle). Hidden from assistive technology: give the row or the bar's cell
// the progress as text if your app shows it.
import { computed } from "vue";
import { useGanttContext, useRowContext } from "../context";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";
import { progressOf, usePreview } from "./bar";

export interface ProgressState {
    /** 0–1 */
    progress: number;
}

export type ProgressProps = PrimitiveProps;

export interface ProgressSlots extends RenderSlot<ProgressState> {
    default?: SlotFunction<ProgressState>;
}

/** The bar's progress (inside `Gantt.Bar`). */
export const Progress: GanttComponent<ProgressProps, ProgressSlots> =
    definePrimitive<ProgressProps, ProgressSlots>(
        "Progress",
        ["as"],
        (props, context) => {
            const gantt = useGanttContext("Progress");
            const row = useRowContext("Progress");
            const live = usePreview(gantt, () => row.value.row.taskId);
            const progress = computed(() =>
                progressOf(live.value.preview, row.value.task.progress),
            );
            return () =>
                renderPart(
                    { tag: "div", as: props.as, context },
                    { progress: progress.value },
                    {
                        "data-gantt-part": "progress",
                        "aria-hidden": "true",
                        style: { inlineSize: `${progress.value * 100}%` },
                    },
                );
        },
    );
