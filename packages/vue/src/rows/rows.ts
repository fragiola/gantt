// `Gantt.Rows` (D11): the rows' layer, as tall as every visible row, rendering only the rows in the
// engine's window (overscan included, the focused row pinned). Its slot is called once per row, in
// a component of its own keyed by the task id, and again only when the row's layout, its index,
// its task or the slot itself changed: one `task.update` renders that row alone, and a scroll frame
// only the rows entering the window.
import type {
    AnyTypes,
    GanttTask,
    GanttTypes,
    Row as LayoutRow,
} from "@fragiola/gantt";
import {
    computed,
    defineComponent,
    h,
    type PropType,
    provide,
    type VNodeChild,
} from "vue";
import { useSlice } from "../composables/use-gantt-value";
import { RowKey, useGanttContext } from "../context";
import { memoSlot } from "../utils/memo-call";
import { px, renderPart } from "../utils/part";
import {
    definePrimitive,
    type GanttComponent,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import { elementRef, type RenderSlot } from "../utils/render";

export interface RowsState {
    /** the visible rows' count (every row whose ancestors are expanded) */
    rowCount: number;
}

export type RowsProps = PrimitiveProps;

/** What `Gantt.Rows`' slot receives per row. */
export interface RowScope<T extends GanttTypes = AnyTypes> {
    /** the row's task, typed by the registry */
    task: GanttTask<T>;
    /** its layout row */
    row: LayoutRow;
}

export interface RowsSlots<T extends GanttTypes = AnyTypes>
    extends RenderSlot<RowsState> {
    /** renders one row (a `Gantt.Row`): `v-slot="{ task, row }"` */
    default?: SlotFunction<RowScope<T>>;
}

type Render = (scope: RowScope) => VNodeChild;

/** One row's call of the slot, with its own subscription to its task. */
const RowSlot = defineComponent({
    name: "GanttRowSlot",
    props: {
        render: Function as PropType<Render | undefined>,
        row: { type: Object as PropType<LayoutRow>, required: true },
        index: { type: Number, required: true },
    },
    setup(props) {
        const context = useGanttContext("Rows");
        const task = useSlice(
            context,
            () => context.model.get("task-by", { id: props.row.taskId }),
            "model",
        );
        const value = computed(() => ({
            row: props.row,
            index: props.index,
            task: task.value as GanttTask,
        }));
        provide(RowKey, value);
        return () =>
            task.value
                ? props.render?.({ task: task.value, row: props.row })
                : null;
    },
});

/** The rows' layer: its block size is every visible row's, and it renders the window's rows. */
export const Rows: GanttComponent<RowsProps, RowsSlots> = definePrimitive<
    RowsProps,
    RowsSlots
>("Rows", ["as"], (props, context) => {
    const gantt = useGanttContext("Rows");
    const { model, engine, layers } = gantt;
    const visible = useSlice(gantt, () => engine.get("visible-rows"), "window");
    const size = useSlice(
        gantt,
        () => [model.get("rows").length, model.get("row-height")],
        "model",
    );
    const render = memoSlot(context.slots);
    const ref = elementRef((element) => {
        layers.rows.value = element;
        return () => {
            layers.rows.value = null;
        };
    });
    return () => {
        const [count, height] = size.value as [number, number];
        const slot = render() as Render | undefined;
        return renderPart(
            {
                tag: "div",
                as: props.as,
                context,
                ref,
                children: () =>
                    visible.value.map(({ row, index }) =>
                        h(RowSlot, {
                            key: row.taskId,
                            render: slot,
                            row,
                            index,
                        }),
                    ),
            },
            { rowCount: count },
            {
                "data-gantt-part": "rows",
                role: "rowgroup",
                style: { position: "relative", blockSize: px(count * height) },
            },
        );
    };
});
