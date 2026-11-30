// The injections of the Gantt primitives. The root's holds the model, its engine and their
// `version` with the registry erased and every feature's keys typed: a child cannot infer the
// root's types through injection, so the typed surface is `typedGantt<T, F>()` and the
// composables' type arguments (`useGantt<Types, typeof features>()`). It never changes while the
// model stays (another model remounts the root): each part reads what it shows through a computed
// on `version` (`useGanttValue`), kept while equal, so a change re-renders only the parts whose
// value changed. The model's state is frozen data, never made reactive: only `version` and the
// layers are refs.
import type {
    AnyTypes,
    GanttEngine,
    GanttFeature,
    GanttModel,
    GanttTask,
    Row,
    ViewLog,
} from "@fragiola/gantt";
import {
    type ComputedRef,
    type InjectionKey,
    inject,
    type Ref,
    type ShallowRef,
} from "vue";

/** Every feature, as the primitives see a model: each feature's keys typed. */
type EveryFeature = readonly [
    GanttFeature<"selection">,
    GanttFeature<"drag">,
    GanttFeature<"linking">,
    GanttFeature<"zoom">,
    GanttFeature<"workingTime">,
    GanttFeature<"scheduling">,
    GanttFeature<"criticalPath">,
    GanttFeature<"baselines">,
    GanttFeature<"reorder">,
];

/** The model as the primitives see it. */
export type AnyGanttModel = GanttModel<AnyTypes, EveryFeature>;

/** The engine as the primitives see it. */
export type AnyGanttEngine = GanttEngine<AnyTypes, EveryFeature>;

/** A layer a preview teleports into. */
export type LayerName = "rows" | "links";

/** The context of a `Gantt.Root`. */
export interface GanttContextValue {
    readonly model: AnyGanttModel;
    readonly engine: AnyGanttEngine;
    /** bumped on every commit of the model and every view change of the engine */
    readonly version: Readonly<Ref<number>>;
    /** whether a change after `version` `since` may change a read of `scope` (of `tasks`) */
    readonly changedSince: ViewLog["changedSince"];
    /** the element of each layer, once it is mounted */
    readonly layers: Readonly<Record<LayerName, ShallowRef<Element | null>>>;
}

export const GanttKey: InjectionKey<GanttContextValue> = Symbol("Gantt");

/** The row a subtree renders: its layout row, its index and its task. */
export interface RowContextValue {
    readonly row: Row;
    readonly index: number;
    readonly task: GanttTask;
}

export const RowKey: InjectionKey<ComputedRef<RowContextValue>> =
    Symbol("GanttRow");

/** The root's context, or the error naming where the part belongs. */
export function useGanttContext(part: string): GanttContextValue {
    const context = inject(GanttKey, null);
    if (!context) throw new Error(`Gantt.${part} must be inside Gantt.Root`);
    return context;
}

/** The row's context, or the error naming where the part belongs. */
export function useRowContext(part: string): ComputedRef<RowContextValue> {
    const row = inject(RowKey, null);
    if (!row) {
        throw new Error(
            `Gantt.${part} must be inside Gantt.Row (inside Gantt.Rows)`,
        );
    }
    return row;
}
