// @fragiola/gantt-vue: the `Gantt` primitives and their composables over the core, and the whole
// core (`export *`), so that a Vue app installs and imports one package. A local export would
// shadow a core name of the same spelling: tests/index.test.ts fails on one.
export * from "@fragiola/gantt";
export type { BarProps, BarSlots, BarState } from "./bar/bar";
export { useBar } from "./bar/bar";
export type {
    ProgressProps,
    ProgressSlots,
    ProgressState,
} from "./bar/progress";
export {
    createGanttRef,
    type GanttHandle,
    type GanttRef,
    useGanttRef,
} from "./composables/create-gantt-ref";
export { type UseGanttResult, useGantt } from "./composables/use-gantt";
export { useGanttValue } from "./composables/use-gantt-value";
export {
    type LinkProps,
    type LinkSlots,
    type LinkState,
    type LinksProps,
    type LinksSlots,
    type LinksState,
    useLink,
} from "./links/links";
export * as Gantt from "./parts";
export type {
    GanttRoot,
    RootBaseProps,
    RootEmits,
    RootEngineEmits,
    RootFeatureProps,
    RootListeners,
    RootProps,
    RootSelectionEmits,
    RootSelectionProps,
    RootSlots,
    RootState,
} from "./root/root";
export {
    type CellProps,
    type CellSlots,
    type CellState,
    type TimelineCellProps,
    useCell,
} from "./rows/cell";
export {
    type RowProps,
    type RowSlots,
    type RowState,
    type TaskPartState,
    useRow,
} from "./rows/row";
export type { RowScope, RowsProps, RowsSlots, RowsState } from "./rows/rows";
export type { ToggleProps, ToggleSlots, ToggleState } from "./rows/toggle";
export {
    type ScaleCellProps,
    type ScaleCellSlots,
    type ScaleCellState,
    type ScaleProps,
    type ScaleRowProps,
    type ScaleRowSlots,
    type ScaleRowState,
    type ScaleSlots,
    type ScaleState,
    useScaleCell,
} from "./scale/scale";
export { type TypedGantt, typedGantt } from "./typed";
export type {
    PartComposableResult,
    PartElementProps,
} from "./utils/part";
export type {
    GanttComponent,
    PrimitiveProps,
    SlotFunction,
} from "./utils/primitive";
export type {
    AsProp,
    ElementRef,
    RenderSlot,
    RenderSlotProps,
} from "./utils/render";
