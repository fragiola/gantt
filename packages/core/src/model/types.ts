// The model's typed surface (D2, D7): the verbs' keys are the core's merged with the installed
// features', so running a command of a feature that is not installed is a type error (and a
// `not_found` result at runtime).
import type {
    CommandListener,
    CommandResult,
    CoreCommands,
    Middleware,
    RunOptions,
} from "../commands/types";
import type { ScaleUnit } from "../dates/units";
import type {
    AnyTypes,
    GanttDocument,
    GanttLink,
    GanttRange,
    GanttTask,
    GanttTypes,
} from "../document/types";
import type { Attributes, GanttFeature } from "../features/define-feature";
import type { FeatureKeysOf } from "../features/types";
import type { LinkPath } from "../layout/link-path";
import type { Axis } from "../scale/axis";
import type { ScaleCell, ScaleRow } from "../scale/cells";
import type { JsonSchema } from "../schema/json-schema";
import type { Bar, Row } from "../state/derived";
import type { ResolvedSettings } from "../state/settings";
import type { GanttState } from "../state/state";
import type { Span } from "../state/times";

/** A list of features (`[selection(), drag()]`); the default is any. */
export type GanttFeatures = readonly GanttFeature[];

/** A command as `model.get("commands")` lists it: a tool definition. */
export interface CommandInfo {
    readonly name: string;
    readonly description: string;
    readonly payloadSchema: JsonSchema;
    readonly resultSchema: JsonSchema;
}

/** The core's `get` keys: each one's payload and result. */
export interface CoreQueries<T extends GanttTypes = AnyTypes> {
    "task-by": {
        payload: { readonly id: string };
        result: GanttTask<T> | undefined;
    };
    "link-by": {
        payload: { readonly id: string };
        result: GanttLink | undefined;
    };
    "children-by": {
        payload: { readonly taskId?: string };
        result: readonly string[];
    };
    rows: { payload: undefined; result: readonly Row[] };
    "row-index-by": { payload: { readonly taskId: string }; result: number };
    settings: { payload: undefined; result: ResolvedSettings };
    scales: { payload: undefined; result: readonly ScaleRow[] };
    "cell-width": { payload: undefined; result: number };
    "row-height": { payload: undefined; result: number };
    range: { payload: undefined; result: GanttRange };
    axis: { payload: undefined; result: Axis };
    "task-span-by": {
        payload: { readonly taskId: string };
        result: Span | undefined;
    };
    "task-duration-by": {
        payload: { readonly taskId: string };
        result: number | undefined;
    };
    "bar-by": { payload: { readonly taskId: string }; result: Bar | undefined };
    "link-path-by": {
        payload: { readonly linkId: string };
        result: LinkPath | undefined;
    };
    "task-links-by": {
        payload: { readonly taskId: string };
        result: readonly GanttLink[];
    };
    "links-in-rows": {
        payload: { readonly from: number; readonly to: number };
        result: readonly string[];
    };
    "scale-cells": {
        payload: { readonly from: number; readonly to: number };
        result: readonly (readonly ScaleCell[])[];
    };
    today: { payload: undefined; result: string };
    "gantt-json": { payload: undefined; result: GanttDocument<T> };
    commands: { payload: undefined; result: readonly CommandInfo[] };
    "row-attributes-by": {
        payload: { readonly taskId: string };
        result: Attributes | undefined;
    };
    "bar-attributes-by": {
        payload: { readonly taskId: string };
        result: Attributes | undefined;
    };
    "link-attributes-by": {
        payload: { readonly linkId: string };
        result: Attributes | undefined;
    };
    "cell-attributes-by": {
        payload: {
            readonly start: number;
            readonly end: number;
            readonly unit: ScaleUnit;
        };
        result: Attributes;
    };
    "root-attributes": { payload: undefined; result: Attributes };
}

/** The core's `is` keys: each one's payload. */
export interface CoreQuestions {
    "task-expanded": { readonly taskId: string };
    "task-visible": { readonly taskId: string };
    readonly: undefined;
}

/** The commands of a model with features `F`. */
export type CommandsOf<T extends GanttTypes, F> = CoreCommands<T> &
    FeatureKeysOf<T, F, "commands">;
/** The `get` keys of a model with features `F`. */
export type QueriesOf<T extends GanttTypes, F> = CoreQueries<T> &
    FeatureKeysOf<T, F, "get">;
/** The `is` keys of a model with features `F`. */
export type QuestionsOf<T extends GanttTypes, F> = CoreQuestions &
    FeatureKeysOf<T, F, "is">;

type Entry = { payload: unknown; result: unknown };
type PayloadOf<M, K extends keyof M> = M[K] extends Entry
    ? M[K]["payload"]
    : never;
type ResultOf<M, K extends keyof M> = M[K] extends Entry
    ? M[K]["result"]
    : never;
/** No argument for a payload of `undefined`, an optional one for an all-optional object. */
type Args<P> = [P] extends [undefined]
    ? []
    : Partial<P> extends P
      ? [payload?: P]
      : [payload: P];

/** What `dispatch` adds to an untrusted command: never read from the input. */
export interface DispatchOptions {
    readonly meta?: Readonly<Record<string, unknown>>;
}

/**
 * The Gantt model: the chart's data and its rules. An immutable state only commands change, usable
 * in plain Node (no DOM). Every member is a verb, and every one is bound.
 */
export interface GanttModel<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = GanttFeatures,
> {
    /** the current state (a new object after every change) */
    readonly state: GanttState<T>;
    /** changes the chart: a command through the middleware chain; never throws on bad input */
    run<C extends keyof CommandsOf<T, F> & string>(
        command: C,
        payload: PayloadOf<CommandsOf<T, F>, C>,
        options?: RunOptions,
    ): CommandResult<ResultOf<CommandsOf<T, F>, C>>;
    /** `run` for untrusted JSON `{ command, payload, transient? }`, validated first */
    dispatch(input: unknown, options?: DispatchOptions): CommandResult;
    /** whether `run` would succeed now (nothing committed or emitted) */
    can<C extends keyof CommandsOf<T, F> & string>(
        command: C,
        payload: PayloadOf<CommandsOf<T, F>, C>,
        options?: RunOptions,
    ): boolean;
    /** what `run` would return, without committing or emitting */
    check<C extends keyof CommandsOf<T, F> & string>(
        command: C,
        payload: PayloadOf<CommandsOf<T, F>, C>,
        options?: RunOptions,
    ): CommandResult<ResultOf<CommandsOf<T, F>, C>>;
    /** reads: a task, the rows, a bar, a link's path, the scale's cells, the JSON, … */
    get<K extends keyof QueriesOf<T, F> & string>(
        key: K,
        ...payload: Args<PayloadOf<QueriesOf<T, F>, K>>
    ): ResultOf<QueriesOf<T, F>, K>;
    /** asks a yes/no question */
    is<K extends keyof QuestionsOf<T, F> & string>(
        key: K,
        ...payload: Args<QuestionsOf<T, F>[K]>
    ): boolean;
    /** adds a middleware around every command (the first added runs outermost); returns its remover */
    use(middleware: Middleware<T>): () => void;
    /** listens to every commit; returns its remover */
    subscribe(listener: CommandListener<T>): () => void;
}
