// `Gantt.Bar` (D10, D13, D14): a task's bar in its timeline cell, at `inset-inline-start` with its
// `inline-size` (0 for a milestone: center your own mark on its start). During a drag the dragged
// bar and its ancestors' bars follow the engine's preview, so a drag frame re-renders only them
// and their links; the model is changed once, by the drop.
import type {
    AnyTypes,
    DragPreview,
    GanttTypes,
    PreviewSpan,
} from "@fragiola/gantt";
import { type ComputedRef, computed } from "vue";
import { useSlice, useTasks } from "../composables/use-gantt-value";
import {
    type GanttContextValue,
    useGanttContext,
    useRowContext,
} from "../context";
import { type TaskPartState, taskState } from "../rows/row";
import { type PartElementProps, px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import type { RenderSlot } from "../utils/render";

export type BarState<T extends GanttTypes = AnyTypes> = TaskPartState<T> & {
    /** its geometry: the preview's during a drag, else the model's */
    inlineStart: number;
    width: number;
    /** the progress shown (0–1): the preview's while dragging the progress handle */
    progress: number;
};

export type BarProps = PrimitiveProps;

export interface BarSlots<T extends GanttTypes = AnyTypes>
    extends RenderSlot<BarState<T>> {
    /** its content (a `Gantt.Progress`, the drag and linking handles), with its state */
    default?: SlotFunction<BarState<T>>;
}

/** @internal the drag preview, when it is the given task's or touches it */
export function usePreview(
    context: GanttContextValue,
    taskId: () => string,
): ComputedRef<{
    span?: PreviewSpan | undefined;
    preview?: DragPreview | undefined;
}> {
    return useSlice(
        context,
        () => {
            const preview = context.engine.get("drag-preview");
            if (!preview) return {};
            const id = taskId();
            if (preview.taskId === id) return { span: preview.bar, preview };
            return { span: preview.ancestors.find((a) => a.taskId === id) };
        },
        "bar",
        useTasks(taskId),
    );
}

/** @internal the progress shown: the preview's while its handle is dragged */
export const progressOf = (
    preview: DragPreview | undefined,
    progress: number | undefined,
): number =>
    preview?.mode === "progress" ? (preview.progress ?? 0) : (progress ?? 0);

/**
 * A bar's part composable: its state and its element's props, both `undefined` when the task has
 * no bar.
 */
export function useBar<T extends GanttTypes = AnyTypes>(): {
    state: ComputedRef<BarState<T> | undefined>;
    props: ComputedRef<PartElementProps | undefined>;
} {
    const context = useGanttContext("Bar");
    const row = useRowContext("Bar");
    const taskId = () => row.value.row.taskId;
    const bar = useSlice(
        context,
        () => context.model.get("bar-by", { taskId: taskId() }),
        "model",
    );
    const attributes = useSlice(
        context,
        () => context.engine.get("bar-attributes-by", { taskId: taskId() }),
        "bar",
        useTasks(taskId),
    );
    const live = usePreview(context, taskId);
    const at = computed(() =>
        bar.value && attributes.value ? (live.value.span ?? bar.value) : null,
    );
    return {
        state: computed(() =>
            at.value
                ? ({
                      ...taskState(row.value, attributes.value),
                      inlineStart: at.value.inlineStart,
                      width: at.value.width,
                      progress: progressOf(
                          live.value.preview,
                          row.value.task.progress,
                      ),
                  } as BarState<T>)
                : undefined,
        ),
        props: computed(() =>
            at.value
                ? {
                      ...attributes.value,
                      style: {
                          position: "absolute",
                          insetInlineStart: px(at.value.inlineStart),
                          inlineSize: px(at.value.width),
                      },
                  }
                : undefined,
        ),
    };
}

/** A task's bar: put a `Gantt.Progress` and the drag and linking handles inside. Nothing for a task without dates. */
export const Bar: GanttComponent<BarProps, BarSlots> = definePrimitive<
    BarProps,
    BarSlots
>("Bar", ["as"], (props, context) => {
    const { state, props: part } = useBar();
    return () =>
        state.value && part.value
            ? renderPart(
                  { tag: "div", as: props.as, context },
                  state.value,
                  part.value,
              )
            : null;
});
