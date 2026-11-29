// @fragiola/gantt-react: the `Gantt` primitives and their hooks over the core, and the whole core
// (`export *`), so that a React app installs and imports one package. A local export would shadow
// a core name of the same spelling: tests/index.test.ts fails on one.
export * from "@fragiola/gantt";
export type { BarProps, BarState } from "./bar/bar";
export { useBar } from "./bar/bar";
export type { ProgressProps, ProgressState } from "./bar/progress";
export { type UseGanttResult, useGantt } from "./hooks/use-gantt";
export { useGanttValue } from "./hooks/use-gantt-value";
export {
    type LinkProps,
    type LinkState,
    type LinksProps,
    type LinksState,
    useLink,
} from "./links/links";
export * as Gantt from "./parts";
export {
    createGanttRef,
    type GanttHandle,
    type GanttRef,
    useGanttRef,
} from "./root/gantt-ref";
export type {
    RootBaseProps,
    RootFeatureProps,
    RootProps,
    RootSelectionProps,
    RootState,
} from "./root/root";
export {
    type CellProps,
    type CellState,
    type TimelineCellProps,
    useCell,
} from "./rows/cell";
export {
    type RowProps,
    type RowState,
    type TaskPartState,
    useRow,
} from "./rows/row";
export type { RowsProps, RowsState } from "./rows/rows";
export type { ToggleProps, ToggleState } from "./rows/toggle";
export {
    type ScaleCellProps,
    type ScaleCellState,
    type ScaleProps,
    type ScaleRowProps,
    type ScaleRowState,
    type ScaleState,
    useScaleCell,
} from "./scale/scale";
export type {
    DivPrimitiveProps,
    PrimitiveProps,
    RenderedProps,
    RenderProp,
    SvgPrimitiveProps,
} from "./utils/render";
