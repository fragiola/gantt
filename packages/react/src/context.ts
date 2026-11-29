// The contexts of the Gantt primitives. The root's holds the model, its engine and their store
// with the registry erased and every feature's keys typed: a child cannot infer the root's types
// through context, so the typed surface is each part's props and the hooks' type arguments
// (`useGantt<Types, typeof features>()`). It never changes while the model stays: each part reads
// what it shows through the store (`useGanttValue`).
import type {
    AnyTypes,
    GanttEngine,
    GanttFeature,
    GanttModel,
    GanttTask,
    Row,
} from "@fragiola/gantt";
import * as React from "react";
import type { GanttStore } from "./store/gantt-store";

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

/** The context of a `Gantt.Root`. */
export interface GanttContextValue {
    readonly model: AnyGanttModel;
    readonly engine: AnyGanttEngine;
    readonly store: GanttStore;
}

export const GanttContext = React.createContext<GanttContextValue | null>(null);

/** The row a subtree renders: its layout row, its index and its task. */
export interface RowContextValue {
    readonly row: Row;
    readonly index: number;
    readonly task: GanttTask;
}

export const RowContext = React.createContext<RowContextValue | null>(null);

/** A context a part needs, or the error naming where it belongs. */
export function useRequired<V>(
    context: React.Context<V | null>,
    part: string,
    inside: string,
): V {
    const value = React.useContext(context);
    if (!value) throw new Error(`Gantt.${part} must be inside Gantt.${inside}`);
    return value;
}

/** The root's context. */
export const useGanttContext = (part: string): GanttContextValue =>
    useRequired(GanttContext, part, "Root");

/** The row's context. */
export const useRowContext = (part: string): RowContextValue =>
    useRequired(RowContext, part, "Row (inside Gantt.Rows)");
