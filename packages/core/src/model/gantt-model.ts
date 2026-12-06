// The Gantt model and its command bus (`architecture/model-api.md`): commands validated against
// their schemas and run through the middleware chain on a draft, the features' state rules after
// each one, one event per commit; `can` and `check` run the same chain as a dry run. Shaped like
// Calendar's (fragiola/calendar, packages/core/src/model/calendar-model.ts, itself from Tree), same
// author and licence, written as closures.
import { COMMANDS } from "../commands/catalogue";
import {
    type CommandDefinition,
    fail,
    invalid,
    type ReduceContext,
} from "../commands/define";
import type {
    BatchStep,
    CommandContext,
    CommandEvent,
    CommandListener,
    CommandResult,
    Middleware,
    RunOptions,
} from "../commands/types";
import { type CreateId, idSource } from "../document/id-source";
import type { AnyTypes, GanttDocument, GanttTypes } from "../document/types";
import {
    documentIssues,
    GanttValidationError,
} from "../document/validate-gantt";
import { missingOwner, requires } from "../features/keys";
import { compose, register } from "../features/registry";
import type { ValidationIssue } from "../schema/json-schema";
import { at, isObject, validate } from "../schema/validate";
import { type Derived, derive } from "../state/derived";
import { createQueries } from "../state/queries";
import { freeze, type GanttState } from "../state/state";
import { createDraft, type Draft } from "./draft";
import type { DispatchOptions, GanttFeatures, GanttModel } from "./types";

/** Options of {@link createGanttModel}. */
export interface GanttModelOptions<F extends GanttFeatures = readonly []> {
    /** the opt-in features, each from its own entry; fixed for the model's life */
    readonly features?: F;
    /** generates the id of a task or a link given without one (default `task-1`, `link-1`, …) */
    readonly createId?: CreateId;
    /** the clock, epoch ms (D25): "today", the default range; default `Date.now` */
    readonly now?: () => number;
}

/** A document with its tasks' and links' ids optional (generated at load). */
export type GanttDocumentInput<T extends GanttTypes = AnyTypes> = Omit<
    GanttDocument<T>,
    "tasks" | "links"
> & {
    readonly tasks: readonly (Omit<GanttDocument<T>["tasks"][number], "id"> & {
        readonly id?: string;
    })[];
    readonly links?: readonly (Omit<
        NonNullable<GanttDocument<T>["links"]>[number],
        "id"
    > & { readonly id?: string })[];
};

/** The issues of a document for a model with `features` (none: an empty list). */
export function validateGantt(
    json: unknown,
    options: { readonly features?: GanttFeatures } = {},
): readonly ValidationIssue[] {
    return documentIssues(json, compose(options.features).installed);
}

/** A frozen copy of JSON data: the app's document is never kept nor frozen. */
function frozenCopy<V>(value: V): V {
    if (!value || typeof value !== "object") return value;
    const copy: Record<string, unknown> = Array.isArray(value)
        ? ([] as never)
        : {};
    for (const key in value) copy[key] = frozenCopy(value[key]);
    return freeze(copy) as V;
}

/**
 * Creates a Gantt model from a v1 document (empty without one), with the opt-in features of
 * `options.features`. An invalid document (a field of a feature that is not installed included)
 * throws a {@link GanttValidationError} listing every problem with its JSON path; a missing feature
 * requirement throws too.
 */
export function createGanttModel<
    T extends GanttTypes = AnyTypes,
    const F extends GanttFeatures = readonly [],
>(
    json: GanttDocumentInput<T> = { version: 1, tasks: [] },
    options: GanttModelOptions<F> = {},
): GanttModel<T, F> {
    const composed = compose(options.features);
    const now = options.now ?? Date.now;
    const issues = documentIssues(json, composed.installed);
    if (issues.length > 0) throw new GanttValidationError(issues);
    const ids = idSource(options.createId);
    const copy = json as GanttDocument;
    const taskIds = new Set(copy.tasks.map((task) => task.id));
    const linkIds = new Set((copy.links ?? []).map((link) => link.id));
    /** An id for a task or link loaded without one: taken, so the next one differs. */
    const fresh = (kind: "task" | "link", taken: Set<string>) => {
        const id = ids.next(kind, (other) => taken.has(other));
        taken.add(id);
        return id;
    };
    const initial: Record<string, unknown> = {
        tasks: copy.tasks.map((task) =>
            frozenCopy(
                task.id === undefined
                    ? { ...task, id: fresh("task", taskIds) }
                    : task,
            ),
        ),
        links: (copy.links ?? []).map((link) =>
            frozenCopy(
                link.id === undefined
                    ? { ...link, id: fresh("link", linkIds) }
                    : link,
            ),
        ),
        settings: frozenCopy(copy.settings ?? {}),
        view: freeze({}),
    };
    let committed = initial as GanttState;
    for (const feature of composed.list) {
        if (feature.init) initial[feature.name] = feature.init(committed);
    }
    committed = freeze(initial) as GanttState;
    let derived: Derived = derive(committed, now, composed.layout);
    const q = createQueries(composed, () => derived, now, COMMANDS);
    const definitions = new Map<string, CommandDefinition>(
        COMMANDS.map((c) => [c.name, c]),
    );
    for (const [name, c] of composed.commands) definitions.set(name, c);
    const middleware: Middleware<T>[] = [];
    const listeners = new Set<CommandListener<T>>();
    const queue: (() => void)[] = [];
    let running = 0;
    let dry = 0;

    const unknown = (command: string, path?: string): CommandResult<never> => {
        const owner = missingOwner("commands", command, composed.installed);
        return owner
            ? fail("not_found", `"${command}" ${requires(owner)}`, path)
            : fail("unknown_command", `unknown command "${command}"`, path);
    };

    /** The rules of every feature on a draft: the first refusal wins. */
    const rules = (d: Draft, load: boolean) => {
        for (const feature of composed.list) {
            const refused = feature.rule?.(d, q, load);
            if (refused) return refused;
        }
        return undefined;
    };

    /** Looks up, validates and runs one command through the middleware on the draft. */
    function chain(
        d: Draft,
        command: string,
        payload: unknown,
        path: string,
        options: RunOptions,
        dryRun: boolean,
        inBatch: boolean,
        steps: BatchStep[],
    ): { result: CommandResult; payload: unknown } {
        const definition = definitions.get(command);
        if (!definition) return { result: unknown(command), payload };
        const bad = invalid(validate(definition.payloadSchema, payload, path));
        if (bad) return { result: bad, payload };
        const context: CommandContext<T> = {
            command,
            payload,
            dryRun,
            transient: options.transient === true,
            inBatch,
            meta: options.meta,
            state: committed as unknown as GanttState<T>,
            get: (key, p) =>
                (key === "task-by" ? d.task(p.id) : d.link(p.id)) as never,
        };
        const reduceContext: ReduceContext = {
            d,
            f: composed,
            run(sub, subPayload, subPath) {
                const ran = chain(
                    d,
                    sub,
                    subPayload,
                    `${subPath}/payload`,
                    options,
                    dryRun,
                    true,
                    steps,
                );
                if (ran.result.ok) {
                    steps.push({
                        command: sub,
                        payload: ran.payload,
                        result: ran.result.value,
                    });
                } else if (ran.result.error.code === "unknown_command") {
                    return fail(
                        ran.result.error.code,
                        ran.result.error.message,
                        `${subPath}/command`,
                    );
                }
                return ran.result;
            },
        };
        let ranWith = payload;
        const core = (): CommandResult => {
            if (context.payload !== payload || middleware.length > 0) {
                const rewritten = invalid(
                    validate(definition.payloadSchema, context.payload, path),
                );
                if (rewritten) return rewritten;
            }
            ranWith = context.payload;
            const result = definition.reduce(
                context.payload as never,
                reduceContext,
            );
            if (!result.ok && path && result.error.path !== undefined) {
                return {
                    ok: false,
                    error: { ...result.error, path: path + result.error.path },
                };
            }
            return result;
        };
        const list = [...middleware];
        const step = (i: number): CommandResult => {
            const m = list[i];
            if (!m) return core();
            let nextResult: CommandResult | undefined;
            const next = () => (nextResult ??= step(i + 1));
            try {
                return (
                    m(context, next) ??
                    nextResult ??
                    fail("vetoed", "a middleware returned no result")
                );
            } catch (thrown) {
                return fail(
                    "middleware_error",
                    thrown instanceof Error ? thrown.message : String(thrown),
                );
            }
        };
        return { result: step(0), payload: ranWith };
    }

    function execute(
        command: string,
        payload: unknown,
        options: RunOptions,
        dryRun: boolean,
        path: string,
    ): CommandResult {
        const d = createDraft(
            committed,
            derived.index(),
            dryRun ? ids.clone() : ids,
            now,
            composed.time,
        );
        const steps: BatchStep[] = [];
        if (dryRun) dry++;
        else running++;
        let ran: { result: CommandResult; payload: unknown };
        try {
            ran = chain(
                d,
                command,
                payload,
                path,
                options,
                dryRun,
                false,
                steps,
            );
            if (ran.result.ok) {
                const refused = rules(d, false);
                if (refused) ran = { result: refused, payload: ran.payload };
            }
        } catch (error) {
            if (!dryRun) running--;
            throw error;
        } finally {
            if (dryRun) dry--;
        }
        if (!ran.result.ok || dryRun) {
            if (!dryRun) running--;
            return ran.result;
        }
        const before = committed;
        committed = d.finish();
        if (committed !== before) {
            derived = derive(committed, now, composed.layout, derived, d);
        }
        const event: CommandEvent<T> = {
            command,
            payload: ran.payload,
            result: ran.result.value,
            before: before as unknown as GanttState<T>,
            after: committed as unknown as GanttState<T>,
            transient: options.transient === true,
            meta: options.meta,
            ...(command === "batch" ? { commands: steps } : {}),
        };
        // a command a listener runs is queued after this one: every listener hears the commits in order
        let thrown: { error: unknown } | undefined;
        for (const listener of [...listeners]) {
            try {
                listener(event);
            } catch (error) {
                thrown ??= { error };
            }
        }
        running--;
        if (thrown) throw thrown.error;
        return ran.result;
    }

    function enqueue(
        command: string,
        payload: unknown,
        options: RunOptions = {},
        path = "",
    ): CommandResult {
        if (dry > 0) return execute(command, payload, options, true, path);
        if (running > 0) {
            queue.push(() => execute(command, payload, options, false, path));
            return fail(
                "queued",
                `"${command}" runs after the command under way`,
            );
        }
        try {
            return execute(command, payload, options, false, path);
        } finally {
            while (running === 0 && queue.length > 0) queue.shift()?.();
        }
    }

    // the rules once at creation (scheduleOnLoad, a selection of tasks that exist)
    const load = createDraft(
        committed,
        derived.index(),
        ids,
        now,
        composed.time,
    );
    const refused = rules(load, true);
    if (refused && !refused.ok) {
        throw new GanttValidationError([
            { path: refused.error.path ?? "", message: refused.error.message },
        ]);
    }
    const loaded = load.finish();
    if (loaded !== committed) {
        committed = loaded;
        derived = derive(committed, now, composed.layout, derived, load);
    }

    const model: GanttModel<T, F> = {
        get state() {
            return committed as unknown as GanttState<T>;
        },
        run: (command, payload, options) =>
            enqueue(command, payload, options) as never,
        can: (command, payload, options) =>
            execute(command, payload, options ?? {}, true, "").ok,
        check: (command, payload, options) =>
            execute(command, payload, options ?? {}, true, "") as never,
        get: (key, ...payload) => q.get(key, payload[0]) as never,
        is: (key, ...payload) => q.is(key, payload[0]),
        dispatch(input: unknown, options: DispatchOptions = {}) {
            if (!isObject(input)) {
                return fail(
                    "invalid_payload",
                    "must be an object { command, payload }",
                    "",
                );
            }
            const { command, payload, transient } = input;
            if (typeof command !== "string") {
                return fail("invalid_payload", "must be a string", "/command");
            }
            if (!definitions.has(command)) return unknown(command, "/command");
            for (const key of Object.keys(input)) {
                if (
                    key !== "command" &&
                    key !== "payload" &&
                    key !== "transient"
                ) {
                    return fail(
                        "invalid_payload",
                        "is not allowed",
                        at("", key),
                    );
                }
            }
            if (transient !== undefined && typeof transient !== "boolean") {
                return fail(
                    "invalid_payload",
                    "must be a boolean",
                    "/transient",
                );
            }
            return enqueue(
                command,
                payload,
                {
                    ...(transient ? { transient } : {}),
                    ...(options.meta ? { meta: options.meta } : {}),
                },
                "/payload",
            );
        },
        use(m) {
            middleware.push(m);
            return () => {
                const i = middleware.indexOf(m);
                if (i >= 0) middleware.splice(i, 1);
            };
        },
        subscribe(listener) {
            const wrapped: CommandListener<T> = (event) => listener(event);
            listeners.add(wrapped);
            return () => {
                listeners.delete(wrapped);
            };
        },
    };
    register(model, composed);
    registerQueries(model, q);
    return model;
}

const queriesOf = new WeakMap<object, ReturnType<typeof createQueries>>();

function registerQueries(model: object, q: ReturnType<typeof createQueries>) {
    queriesOf.set(model, q);
}

/** A model's queries (for its engine). */
export const modelQueries = (model: object): ReturnType<typeof createQueries> =>
    queriesOf.get(model) as ReturnType<typeof createQueries>;
