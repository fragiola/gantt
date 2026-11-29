// The features' names and their keys, as types (they cost no bytes): every feature's commands,
// `get` and `is` keys, and engine keys, by the feature's name. The verbs of a model are typed by
// the features it installs.
import type { GanttRange, GanttTypes } from "../document/types";
import type { LogicalPoint } from "../layout/link-path";

type NoKeys = Record<never, never>;

/** A bar's previewed geometry during a drag, or a span (axis ms) of a summary. */
export interface PreviewSpan {
    readonly taskId: string;
    readonly start: number;
    readonly end: number;
    readonly inlineStart: number;
    readonly width: number;
}

/** The drag preview (D14): the dragged task, its links' paths and its ancestors' spans. */
export interface DragPreview {
    readonly taskId: string;
    readonly mode: "move" | "start" | "end" | "progress";
    /** the candidate dates, as document values */
    readonly start: string;
    readonly end?: string;
    readonly progress?: number;
    readonly bar: PreviewSpan;
    readonly links: readonly {
        readonly linkId: string;
        readonly points: readonly LogicalPoint[];
    }[];
    readonly ancestors: readonly PreviewSpan[];
    /** `model.can` refuses the candidate */
    readonly refused: boolean;
    /** a keyboard drag (`data-grabbed`) */
    readonly grabbed: boolean;
}

/** The link preview (D16): from a task's end to the pointer or to a target's end. */
export interface LinkPreview {
    readonly fromTaskId: string;
    readonly fromEnd: "start" | "finish";
    readonly toTaskId?: string;
    readonly toEnd?: "start" | "finish";
    readonly points: readonly LogicalPoint[];
    readonly refused: boolean;
}

/** The drop indicator of a row drag (D22). */
export interface DropIndicator {
    readonly taskId: string;
    readonly targetId: string;
    readonly position: "before" | "after" | "inside";
    readonly row: number;
    readonly refused: boolean;
}

/** A level of `zoom()`. */
export interface ZoomLevel {
    readonly scales: readonly {
        readonly unit: string;
        readonly step: number;
    }[];
    readonly cellWidth: number;
    readonly minCellWidth: number;
    readonly maxCellWidth: number;
}

/** Every feature's keys, by its name. */
export interface FeatureMaps<_T extends GanttTypes> {
    selection: {
        commands: {
            "selection.set": {
                payload: { readonly taskIds: readonly string[] };
                result: { readonly taskIds: readonly string[] };
            };
        };
        get: {
            "selected-task-ids": {
                payload: undefined;
                result: readonly string[];
            };
        };
        is: { "task-selected": { readonly taskId: string } };
        engineGet: NoKeys;
    };
    drag: {
        commands: NoKeys;
        get: NoKeys;
        is: NoKeys;
        engineGet: {
            "drag-preview": {
                payload: undefined;
                result: DragPreview | undefined;
            };
        };
    };
    linking: {
        commands: NoKeys;
        get: NoKeys;
        is: NoKeys;
        engineGet: {
            "link-preview": {
                payload: undefined;
                result: LinkPreview | undefined;
            };
        };
    };
    zoom: {
        commands: {
            "zoom.set": {
                payload: {
                    readonly level: number;
                    readonly cellWidth?: number;
                };
                result: { readonly level: number; readonly cellWidth: number };
            };
            "zoom.in": {
                payload: { readonly anchor?: string };
                result: { readonly level: number; readonly cellWidth: number };
            };
            "zoom.out": {
                payload: { readonly anchor?: string };
                result: { readonly level: number; readonly cellWidth: number };
            };
        };
        get: {
            "zoom-level": {
                payload: undefined;
                result: { readonly level: number; readonly cellWidth: number };
            };
            "zoom-levels": { payload: undefined; result: readonly ZoomLevel[] };
        };
        is: NoKeys;
        engineGet: NoKeys;
    };
    workingTime: {
        commands: NoKeys;
        get: NoKeys;
        is: { "time-working": { readonly at: string } };
        engineGet: NoKeys;
    };
    scheduling: {
        commands: {
            "project.schedule": {
                payload: { readonly mode?: "push" | "strict" };
                result: { readonly taskIds: readonly string[] };
            };
        };
        get: NoKeys;
        is: NoKeys;
        engineGet: NoKeys;
    };
    criticalPath: {
        commands: NoKeys;
        get: {
            "critical-tasks": { payload: undefined; result: readonly string[] };
            "task-slack-by": {
                payload: { readonly taskId: string };
                result: number | undefined;
            };
        };
        is: {
            "task-critical": { readonly taskId: string };
            "link-critical": { readonly linkId: string };
        };
        engineGet: NoKeys;
    };
    baselines: {
        commands: {
            "task.set-baseline": {
                payload: {
                    readonly taskId: string;
                    readonly baseline?: GanttRange | null;
                };
                result: { readonly taskId: string };
            };
            "project.set-baseline": {
                payload: { readonly taskIds?: readonly string[] };
                result: { readonly taskIds: readonly string[] };
            };
        };
        get: {
            "baseline-bar-by": {
                payload: { readonly taskId: string };
                result:
                    | {
                          readonly taskId: string;
                          readonly inlineStart: number;
                          readonly width: number;
                          readonly row: number;
                      }
                    | undefined;
            };
        };
        is: NoKeys;
        engineGet: NoKeys;
    };
    reorder: {
        commands: {
            "task.reorder": {
                payload: {
                    readonly taskId: string;
                    readonly to: {
                        readonly parentId?: string;
                        readonly index: number;
                    };
                };
                result: { readonly taskId: string };
            };
            "task.indent": {
                payload: { readonly taskId: string };
                result: { readonly taskId: string };
            };
            "task.outdent": {
                payload: { readonly taskId: string };
                result: { readonly taskId: string };
            };
        };
        get: NoKeys;
        is: NoKeys;
        engineGet: {
            "drop-indicator": {
                payload: undefined;
                result: DropIndicator | undefined;
            };
        };
    };
}

/** A feature's name: its factory's (`workingTime` for `workingTime()`). */
export type FeatureName = keyof FeatureMaps<GanttTypes>;

/** The names of the features of a list. */
export type InstalledOf<F> = F extends readonly (infer X)[]
    ? X extends { readonly name: infer N extends FeatureName }
        ? N
        : never
    : never;

type UnionToIntersection<U> = (
    U extends unknown
        ? (x: U) => void
        : never
) extends (x: infer I) => void
    ? I
    : never;

/** One kind of key map (`commands`, `get`, …) of the installed features, merged. */
export type FeatureKeysOf<
    T extends GanttTypes,
    F,
    K extends "commands" | "get" | "is" | "engineGet",
> = UnionToIntersection<FeatureMaps<T>[InstalledOf<F>][K]>;
