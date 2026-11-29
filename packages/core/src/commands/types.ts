// The types of the command bus: results, errors, events, middleware, and every command's payload
// and result by name (the core's and the features'; types cost no bytes, the code of a feature's
// commands stays in its entry).
import type {
    AnyTypes,
    GanttLink,
    GanttRange,
    GanttSettings,
    GanttTask,
    GanttTypes,
    LinkType,
    TaskFlags,
    TaskKindData,
    TaskType,
} from "../document/types";
import type { ValidationIssue } from "../schema/json-schema";
import type { GanttState } from "../state/state";

/** Why a command did not apply. */
export type CommandErrorCode =
    | "not_found"
    | "refused"
    | "vetoed"
    | "invalid_payload"
    | "unknown_command"
    | "middleware_error"
    | "queued";

/** What a refused command says: a code, a message, where, and (for `refused`) the reason. */
export interface CommandError {
    readonly code: CommandErrorCode;
    readonly message: string;
    /** the JSON pointer into the payload */
    readonly path?: string;
    /** why a rule refused it (`readonly`, `movable`, `summary`, `cycle`, …) */
    readonly reason?: string;
    readonly issues?: readonly ValidationIssue[];
}

/** A command's outcome: never a throw. */
export type CommandResult<R = unknown> =
    | { readonly ok: true; readonly value: R }
    | { readonly ok: false; readonly error: CommandError };

/** A task as `task.add` takes it: its `id` is generated when absent. */
export type TaskInput<T extends GanttTypes = AnyTypes> = Omit<
    GanttTask<T>,
    "id" | "parentId"
> & { readonly id?: string; readonly parentId?: string };

/** The fields `task.update` changes: `null` removes an optional one. */
export type TaskPatch = {
    readonly type?: TaskType;
    readonly start?: string | null;
    readonly end?: string | null;
    readonly progress?: number | null;
    readonly expanded?: boolean | null;
    readonly manual?: boolean | null;
    readonly kind?: string | null;
    readonly data?: unknown;
} & { readonly [K in keyof TaskFlags]?: boolean | null };

/** The settings `settings.set` changes: `null` removes one (back to its default). */
export type SettingsPatch = {
    readonly [K in keyof GanttSettings]?: GanttSettings[K] | null;
};

/** A time delta: whole days keep the wall clock, minutes are an instant delta. */
export interface TimeDelta {
    readonly days?: number;
    readonly minutes?: number;
}

/** The core's commands: each one's payload and result. */
export interface CoreCommands<T extends GanttTypes = AnyTypes> {
    "task.add": {
        payload: {
            readonly task: TaskInput<T>;
            readonly to?: {
                readonly parentId?: string;
                readonly index?: number;
            };
        };
        result: { readonly id: string };
    };
    "task.update": {
        payload: { readonly taskId: string; readonly fields: TaskPatch };
        result: { readonly taskId: string };
    };
    "task.move": {
        /** a new start, or a delta (one of them) */
        payload: {
            readonly taskId: string;
            readonly start?: string;
            readonly delta?: TimeDelta;
        };
        result: { readonly taskIds: readonly string[] };
    };
    "task.resize": {
        payload: {
            readonly taskId: string;
            readonly edge: "start" | "end";
            readonly to: string;
        };
        result: { readonly taskId: string };
    };
    "task.set-progress": {
        payload: { readonly taskId: string; readonly progress: number };
        result: { readonly taskId: string };
    };
    "task.remove": {
        payload: { readonly taskId: string };
        result: {
            readonly taskIds: readonly string[];
            readonly linkIds: readonly string[];
        };
    };
    "task.set-expanded": {
        payload: { readonly taskId: string; readonly expanded: boolean };
        result: { readonly taskId: string };
    };
    "task.set-data": {
        payload: {
            readonly taskId: string;
            readonly data: TaskKindData<T>["data"];
        };
        result: { readonly taskId: string };
    };
    "task.set-flags": {
        payload: {
            readonly taskId: string;
            readonly flags: {
                readonly [K in keyof TaskFlags]?: boolean | null;
            };
        };
        result: { readonly taskId: string };
    };
    "link.add": {
        payload: {
            readonly link: Omit<GanttLink, "id"> & { readonly id?: string };
        };
        result: { readonly id: string };
    };
    "link.update": {
        payload: {
            readonly linkId: string;
            readonly fields: {
                readonly type?: LinkType;
                readonly lag?: number | null;
            };
        };
        result: { readonly linkId: string };
    };
    "link.remove": {
        payload: { readonly linkId: string };
        result: { readonly linkId: string };
    };
    "settings.set": {
        payload: { readonly settings: SettingsPatch };
        result: { readonly settings: GanttSettings };
    };
    "view.set-range": {
        payload: { readonly range: GanttRange | null };
        result: { readonly range: GanttRange | null };
    };
    batch: {
        payload: {
            readonly commands: readonly {
                readonly command: string;
                readonly payload: unknown;
            }[];
        };
        result: { readonly results: readonly unknown[] };
    };
}

/** A core command's name. */
export type CoreCommandName = keyof CoreCommands;

/** One step of a batch, as its event lists it. */
export interface BatchStep {
    readonly command: string;
    readonly payload: unknown;
    readonly result: unknown;
}

/** One commit, as `model.subscribe` hears it. */
export interface CommandEvent<T extends GanttTypes = AnyTypes> {
    readonly command: string;
    readonly payload: unknown;
    readonly result: unknown;
    readonly before: GanttState<T>;
    readonly after: GanttState<T>;
    readonly transient: boolean;
    readonly meta: Readonly<Record<string, unknown>> | undefined;
    /** the steps of a `batch` */
    readonly commands?: readonly BatchStep[];
}

/** Options of `run`, `can` and `check`. */
export interface RunOptions {
    /** a step of a continuous gesture (the core's own gestures never commit one) */
    readonly transient?: boolean;
    /** free-form data for middleware and listeners */
    readonly meta?: Readonly<Record<string, unknown>>;
}

/** What a middleware sees: the command, its payload (replaceable), and the state it runs on. */
export interface CommandContext<T extends GanttTypes = AnyTypes> {
    readonly command: string;
    payload: unknown;
    readonly dryRun: boolean;
    readonly transient: boolean;
    readonly inBatch: boolean;
    readonly meta: Readonly<Record<string, unknown>> | undefined;
    /** the committed state */
    readonly state: GanttState<T>;
    /** a task or a link as the command sees it (inside a batch, after the earlier steps) */
    get(
        key: "task-by" | "link-by",
        payload: { readonly id: string },
    ): GanttTask<T> | GanttLink | undefined;
}

/** A middleware: calls `next()` to run the command (or returns a result to stop it). */
export type Middleware<T extends GanttTypes = AnyTypes> = (
    context: CommandContext<T>,
    next: () => CommandResult,
) => CommandResult | undefined;

/** A listener of every commit. */
export type CommandListener<T extends GanttTypes = AnyTypes> = (
    event: CommandEvent<T>,
) => void;
