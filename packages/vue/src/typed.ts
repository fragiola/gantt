// The `Gantt` namespace typed by the app's registry and features, for templates (Calendar's
// `typedCalendar`, fragiola/calendar packages/vue/src/typed.ts, same author and licence).
import type { GanttFeatures, GanttTypes } from "@fragiola/gantt";
import type { BarProps, BarSlots } from "./bar/bar";
import type { ProgressProps, ProgressSlots } from "./bar/progress";
import type {
    LinkProps,
    LinkSlots,
    LinksProps,
    LinksSlots,
} from "./links/links";
import * as parts from "./parts";
import type { RootEmits, RootProps, RootSlots } from "./root/root";
import type { CellProps, CellSlots, TimelineCellProps } from "./rows/cell";
import type { RowProps, RowSlots } from "./rows/row";
import type { RowsProps, RowsSlots } from "./rows/rows";
import type { ToggleProps, ToggleSlots } from "./rows/toggle";
import type {
    ScaleCellProps,
    ScaleCellSlots,
    ScaleProps,
    ScaleRowProps,
    ScaleRowSlots,
    ScaleSlots,
} from "./scale/scale";
import type { GanttComponent } from "./utils/primitive";

/**
 * The `Gantt` primitives typed by the registry `T` (the tasks the slots and states receive, the
 * root's `model`) and the features `F` (the root's `v-model:selected` with `selection()`).
 */
export interface TypedGantt<
    T extends GanttTypes,
    F extends GanttFeatures = readonly [],
> {
    Bar: GanttComponent<BarProps, BarSlots<T>>;
    Cell: GanttComponent<CellProps, CellSlots<T>>;
    Link: GanttComponent<LinkProps, LinkSlots>;
    Links: GanttComponent<LinksProps, LinksSlots>;
    Progress: GanttComponent<ProgressProps, ProgressSlots>;
    Root: GanttComponent<RootProps<T, F>, RootSlots, RootEmits<F>>;
    Row: GanttComponent<RowProps, RowSlots<T>>;
    Rows: GanttComponent<RowsProps, RowsSlots<T>>;
    Scale: GanttComponent<ScaleProps, ScaleSlots>;
    ScaleCell: GanttComponent<ScaleCellProps, ScaleCellSlots>;
    ScaleRow: GanttComponent<ScaleRowProps, ScaleRowSlots>;
    TimelineCell: GanttComponent<TimelineCellProps, CellSlots<T>>;
    Toggle: GanttComponent<ToggleProps, ToggleSlots>;
}

/**
 * The `Gantt` primitives typed by your registry and your features: what React writes as type
 * arguments (`<Gantt.Rows<Types>>`), which a Vue template cannot pass. The same components, typed:
 *
 * ```ts
 * const Gantt = typedGantt<Types, typeof features>();
 * // <Gantt.Root :model="model" v-model:selected="selected">: compiles with selection()
 * ```
 */
export function typedGantt<
    T extends GanttTypes,
    F extends GanttFeatures = readonly [],
>(): TypedGantt<T, F> {
    return parts as unknown as TypedGantt<T, F>;
}
