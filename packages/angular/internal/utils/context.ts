// The injection tokens of the Gantt directives (React's contexts, Vue's injections). The root's
// holds the model and the engine with the registry erased (`AnyTypes`) and every feature's keys
// typed: a child cannot infer the root's `T` and `F` through injection, so the typed surface is
// the root's inputs and the injection functions' type arguments (`injectGantt<Types, typeof
// features>()`). Each part reads what it shows through the root's `version` (`ganttValue`), kept
// while equal, so a change renders again only the parts whose value changed. The model's state is
// frozen data, never put in a signal of its own: only `version`, the model, the engine and the
// layers are signals.
import { InjectionToken, inject, type Signal } from "@angular/core";
import type {
    AnyTypes,
    GanttEngine,
    GanttFeature,
    GanttFeatures,
    GanttModel,
    GanttTask,
    GanttTypes,
    PartScope,
    Row,
    ViewLog,
} from "@fragiola/gantt";

/** Every feature, as the directives see a model: each feature's keys typed. */
export type EveryFeature = readonly [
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

/** The model as the directives see it. */
export type AnyGanttModel = GanttModel<AnyTypes, EveryFeature>;

/** The engine as the directives see it. */
export type AnyGanttEngine = GanttEngine<AnyTypes, EveryFeature>;

/** A layer a preview is moved into. */
export type LayerName = "rows" | "links";

/** The context of a `[ganttRoot]`. */
export interface GanttContext {
    /** the root's model (its `ganttRoot` input, or the one it created) */
    readonly model: Signal<AnyGanttModel>;
    /** the engine of that model (another model makes another one) */
    readonly engine: Signal<AnyGanttEngine>;
    /** the root was rendered in a browser: its engine is attached and the model subscribed */
    readonly rendered: Signal<boolean>;
    /** bumped on every commit of the model and every view change of the engine */
    readonly version: Signal<number>;
    /**
     * a signal per part scope, set to `version` on the changes that may change a read of it (the
     * core's `affects`, for any task; a commit: every scope): a part is not notified of the others
     */
    readonly changes: Readonly<Record<PartScope, Signal<number>>>;
    /** whether a change after `version` `since` may change a read of `scope` (of `tasks`) */
    readonly changedSince: ViewLog["changedSince"];
    /** the element of each layer, once its directive is created */
    readonly layers: Readonly<Record<LayerName, Signal<Element | null>>>;
    /** sets a layer's element (`[ganttRows]`, `[ganttLinks]`) */
    setLayer(name: LayerName, element: Element | null): void;
    /** the names of the model's commands (a feature's tell it is installed: `selection.set`) */
    readonly commands: Signal<ReadonlySet<string>>;
    /** warns once per message and root */
    warn(message: string): void;
}

export const GANTT_CONTEXT = new InjectionToken<GanttContext>("Gantt");

/** The row a view of `ganttRowsItem` renders: its layout row, its index and its task. */
export interface RowContext {
    readonly row: Signal<Row>;
    readonly index: Signal<number>;
    readonly task: Signal<GanttTask>;
}

/** Given by each row's view of `<ng-template ganttRowsItem>` to what it holds. */
export const GANTT_ROW = new InjectionToken<RowContext>("GanttRow");

/** The root's context, or the error naming where a part belongs. */
export function injectGanttContext(part: string): GanttContext {
    const context = inject(GANTT_CONTEXT, { optional: true });
    if (!context) throw new Error(`${part} must be used inside [ganttRoot]`);
    return context;
}

/** The row's context, or the error naming where a part belongs. */
export function injectRowContext(part: string): RowContext {
    const row = inject(GANTT_ROW, { optional: true });
    if (!row) {
        throw new Error(
            `${part} must be used inside a row (<ng-template ganttRowsItem>)`,
        );
    }
    return row;
}

/** A model of any registry and features, seen as the directives see it. */
export function eraseModel<T extends GanttTypes, F extends GanttFeatures>(
    model: GanttModel<T, F>,
): AnyGanttModel {
    return model as unknown as AnyGanttModel;
}

/** The erased model seen with the registry and features the caller declares. */
export function typedModel<
    T extends GanttTypes,
    F extends GanttFeatures = readonly [],
>(model: AnyGanttModel): GanttModel<T, F> {
    return model as unknown as GanttModel<T, F>;
}

/** The erased engine seen with the registry and features the caller declares. */
export function typedEngine<
    T extends GanttTypes,
    F extends GanttFeatures = readonly [],
>(engine: AnyGanttEngine): GanttEngine<T, F> {
    return engine as unknown as GanttEngine<T, F>;
}
