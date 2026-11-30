// `Gantt.Root` (D11, D12): the chart's one scroll container and its treegrid. It takes a model (or
// creates one from its props), creates the model's engine and attaches it to its element, and
// provides its parts the context they read their values from. Another model remounts the chart (a
// new engine), which keeps the scroll position.
import {
    type AnyTypes,
    type CreateId,
    createGanttEngine,
    createGanttModel,
    createViewLog,
    type EngineEvent,
    type EngineHost,
    type GanttDocumentInput,
    type GanttFeature,
    type GanttFeatures,
    type GanttModel,
    type GanttTypes,
    type ViewChange,
    type Viewport,
} from "@fragiola/gantt";
import {
    type AllowedComponentProps,
    type ComponentCustomProps,
    defineComponent,
    h,
    onBeforeUnmount,
    onMounted,
    onScopeDispose,
    provide,
    shallowRef,
    toRaw,
    type VNode,
    type VNodeProps,
    watch,
} from "vue";
import type { GanttRef } from "../composables/create-gantt-ref";
import { setGanttRef } from "../composables/create-gantt-ref";
import { flagsOf, sameValue, useSlice } from "../composables/use-gantt-value";
import {
    type AnyGanttEngine,
    type AnyGanttModel,
    type GanttContextValue,
    GanttKey,
} from "../context";
import { renderPart } from "../utils/part";
import {
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive";
import { elementRef, onClient, type RenderSlot } from "../utils/render";

export interface RootState {
    /** `settings.readonly` (`data-readonly`) */
    readonly: boolean;
    /** the root's computed direction is right-to-left */
    rtl: boolean;
}

type EventOf<K extends EngineEvent["type"]> = Extract<EngineEvent, { type: K }>;

/** The names of the features of a list. */
type Installed<F> = F extends readonly (infer X)[]
    ? X extends GanttFeature<infer N>
        ? N
        : never
    : never;

export interface RootBaseProps<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> extends PrimitiveProps {
    /**
     * the model: its middleware sees every command the chart runs, its listeners every change.
     * Another model remounts the chart (a new engine, which keeps the scroll position). Give it, or
     * let the root create one from the props below (read once, at mount)
     */
    model?: GanttModel<T, F> | undefined;
    /** the document of the model the root creates */
    defaultDocument?: GanttDocumentInput<T> | undefined;
    /** the features of the model the root creates: `[drag(), linking()]`, each from its entry */
    features?: F | undefined;
    /** the clock of the model the root creates (D25) */
    now?: (() => number) | undefined;
    /** the id generator of the model the root creates */
    createId?: CreateId | undefined;
    /** the task list's column count: its `Gantt.Cell`s, before the timeline cell (default 1) */
    columns?: number | undefined;
    /** rows rendered beyond each edge of the viewport (default 4; read with each new model) */
    overscanRows?: number | undefined;
    /** pixels of time rendered beyond each edge (default 200; read with each new model) */
    overscanInline?: number | undefined;
    /** the frames, timers and observer the engine uses instead of the window's (tests) */
    host?: Partial<EngineHost> | undefined;
    /** access to the model and the engine from outside the root (`useGanttRef`) */
    ganttRef?: GanttRef<T, F> | undefined;
}

/** The controlled prop of `selection()` (its `rootProps`): `v-model:selected`. */
export interface RootSelectionProps {
    /** controlled selection (`v-model:selected`): a new list runs `selection.set` */
    selected?: readonly string[] | undefined;
}

/** The events of `selection()`'s controlled prop. */
export type RootSelectionEmits = {
    /** the selected task ids, after every change (`v-model:selected`) */
    "update:selected": (taskIds: readonly string[]) => void;
    /** the same as `update:selected` */
    selectedChange: (taskIds: readonly string[]) => void;
};

/** A feature's root props, present only when the feature is installed. */
export type RootFeatureProps<F> =
    "selection" extends Installed<F>
        ? RootSelectionProps
        : {
              selected?: never;
              "onUpdate:selected"?: never;
              onSelectedChange?: never;
          };

/** The props of `Gantt.Root`: a feature's own props compile only when it is installed. */
export type RootProps<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> = RootBaseProps<T, F> & RootFeatureProps<F>;

/** The engine's events: `@task-click`, `@link-click`, `@announce`. */
export type RootEngineEmits = {
    /** a press on a task's row or bar that did not become a gesture */
    taskClick: (event: EventOf<"task-click">) => void;
    /** a press on a link that did not become a gesture */
    linkClick: (event: EventOf<"link-click">) => void;
    /** what a keyboard gesture did, for the app's own live region */
    announce: (event: EventOf<"announce">) => void;
};

/** The events of `Gantt.Root`: the engine's, and `selection()`'s when it is installed. */
export type RootEmits<F extends GanttFeatures = readonly []> = RootEngineEmits &
    ("selection" extends Installed<F> ? RootSelectionEmits : unknown);

export interface RootSlots extends RenderSlot<RootState> {
    /** the chart: `Gantt.Scale`, `Gantt.Rows`, `Gantt.Links`, the previews */
    default?: SlotFunction<RootState>;
}

const ROOT_PROPS = [
    "model",
    "defaultDocument",
    "features",
    "now",
    "createId",
    "columns",
    "overscanRows",
    "overscanInline",
    "host",
    "ganttRef",
    "selected",
    "as",
] as const;

const ROOT_EMITS = [
    "taskClick",
    "linkClick",
    "announce",
    "update:selected",
    "selectedChange",
] as const;

const EMPTY = { version: 1, tasks: [] } as const;

/** The root's props as its implementation reads them. */
type ChartProps = RootBaseProps<AnyTypes, GanttFeatures> &
    RootSelectionProps & {
        /** the viewport of the engine this chart replaces, and where it hands its own */
        scroll: { last?: AnyGanttEngine | undefined };
    };

/** The chart of one model: it owns the engine, so it lives as long as the model does. */
const RootChart = definePrimitive<
    ChartProps,
    RootSlots,
    Record<string, (...args: never[]) => void>
>(
    "RootChart",
    [...ROOT_PROPS, "scroll"],
    (props, context) => {
        const { emit } = context;
        const given = toRaw(props.model);
        const model = (given ??
            createGanttModel(props.defaultDocument ?? EMPTY, {
                ...(props.features && { features: props.features }),
                ...(props.now && { now: props.now }),
                ...(props.createId && { createId: props.createId }),
            })) as unknown as AnyGanttModel;
        const view: Viewport | undefined = props.scroll.last?.get("viewport");
        const engine = createGanttEngine(model, {
            columns: props.columns ?? 1,
            ...(props.overscanRows !== undefined && {
                overscanRows: props.overscanRows,
            }),
            ...(props.overscanInline !== undefined && {
                overscanInline: props.overscanInline,
            }),
            ...(props.host && { host: props.host }),
            ...(view && {
                scroll: { inline: view.scrollInline, block: view.scrollBlock },
            }),
        }) as AnyGanttEngine;
        props.scroll.last = engine;

        const log = createViewLog();
        const version = shallowRef(0);
        const bump = (view?: ViewChange) => {
            log.add(view);
            version.value = log.version();
        };
        const gantt: GanttContextValue = {
            model,
            engine,
            version,
            changedSince: log.changedSince,
            layers: { rows: shallowRef(null), links: shallowRef(null) },
        };
        provide(GanttKey, gantt);

        // on the client only: a server render never subscribes to a model other requests may share
        const selection = model
            .get("commands")
            .some((command) => command.name === "selection.set");
        const select = () => {
            const selected = toRaw(props.selected);
            if (
                selected &&
                !sameValue(selected, model.get("selected-task-ids"))
            )
                model.run("selection.set", { taskIds: [...selected] });
        };
        onClient(() => {
            onScopeDispose(model.subscribe(() => bump()));
            onScopeDispose(
                engine.subscribe((event) => {
                    if (event.type === "change") bump(event.view);
                    else if (event.type === "task-click")
                        emit("taskClick", event);
                    else if (event.type === "link-click")
                        emit("linkClick", event);
                    else if (event.type === "announce") emit("announce", event);
                }),
            );
            if (!selection) return;
            // `selection()`'s controlled prop, before the first render
            select();
            let was = model.get("selected-task-ids");
            onScopeDispose(
                model.subscribe(() => {
                    const next = model.get("selected-task-ids");
                    if (next === was) return;
                    was = next;
                    emit("update:selected", next);
                    emit("selectedChange", next);
                }),
            );
        });
        if (selection) watch(() => toRaw(props.selected), select);
        watch(
            () => props.columns ?? 1,
            (columns) => engine.adapter.configure({ columns }),
        );

        // the gantt ref: the model and the engine while mounted
        const handle = { model, engine } as never;
        let mounted = false;
        onMounted(() => {
            mounted = true;
            if (props.ganttRef) setGanttRef(props.ganttRef, handle);
        });
        watch(
            () => props.ganttRef,
            (next, previous) => {
                if (previous) setGanttRef(previous, null);
                if (next && mounted) setGanttRef(next, handle);
            },
        );
        onBeforeUnmount(() => {
            mounted = false;
            if (props.ganttRef) setGanttRef(props.ganttRef, null);
        });

        const ref = elementRef((element) => {
            engine.adapter.attach(element);
            return () => engine.adapter.detach();
        });
        const attributes = useSlice(
            gantt,
            () => engine.get("root-attributes"),
            "model",
        );
        const rtl = useSlice(gantt, () => engine.is("rtl"), "model");
        return () => {
            const state = {
                readonly: false,
                ...flagsOf(attributes.value),
                rtl: rtl.value,
            } as RootState;
            return renderPart(
                { tag: "div", as: props.as, context, ref },
                state,
                {
                    ...attributes.value,
                    style: { position: "relative", overflow: "auto" },
                },
            );
        };
    },
    { emits: ROOT_EMITS },
);

/** a key per model object: another model remounts the chart (`-1` for none) */
const modelKeys = new WeakMap<object, number>();
let nextModelKey = 0;
function keyOfModel(model: object | undefined): number {
    if (model === undefined) return -1;
    let key = modelKeys.get(model);
    if (key === undefined) {
        key = nextModelKey++;
        modelKeys.set(model, key);
    }
    return key;
}

/** The root's props as Vue declares them. */
const DECLARED = Object.fromEntries(ROOT_PROPS.map((name) => [name, null]));

/** The events of `Gantt.Root` as listener props (`@task-click`, `@update:selected`, …). */
export type RootListeners<F extends GanttFeatures = readonly []> = {
    [K in keyof RootEmits<F> & string as `on${Capitalize<K>}`]?:
        | RootEmits<F>[K]
        | undefined;
};

/**
 * `Gantt.Root`'s type: generic over the registry `T` and the features `F`, inferred from its
 * `model` (or `features`, or `gantt-ref`), as React's `Root<T, F>` infers them from its props. A
 * template passes no type arguments: `<Gantt.Root :model="model" v-model:selected="ids">` compiles
 * when the model has `selection()`. (`__ctx` is how `vue-tsc` reads a generic component's slots,
 * as it writes them for a `<script setup generic>` one.)
 */
export type GanttRoot = <
    T extends GanttTypes = AnyTypes,
    const F extends GanttFeatures = readonly [],
>(
    props: RootProps<T, F> &
        RootListeners<F> &
        AllowedComponentProps &
        ComponentCustomProps &
        VNodeProps &
        Record<string, unknown>,
    context?: unknown,
) => VNode & {
    __ctx?: {
        props: RootProps<T, F> & RootListeners<F>;
        attrs: Record<string, unknown>;
        slots: RootSlots;
        emit: unknown;
        expose: (exposed: object) => void;
    };
};

/**
 * The chart (`data-gantt-part="root"`): the treegrid and its one scroll container (the scale
 * header, the rows and the links inside it). Size it yourself (a height, or a flex item): it
 * scrolls both ways. Its features are inferred from its `model` (or `features`); `typedGantt<T,
 * F>()` types it explicitly.
 */
export const Root = defineComponent({
    name: "GanttRoot",
    inheritAttrs: false,
    props: DECLARED,
    emits: [...ROOT_EMITS],
    setup(props, { attrs, slots, emit }) {
        const scroll: ChartProps["scroll"] = {};
        const forward = Object.fromEntries(
            ROOT_EMITS.map((event) => [
                `on${event[0]?.toUpperCase()}${event.slice(1)}`,
                (value: unknown) => emit(event, value as never),
            ]),
        );
        return () =>
            h(
                RootChart,
                {
                    ...attrs,
                    ...props,
                    ...forward,
                    scroll,
                    key: keyOfModel(toRaw((props as { model?: object }).model)),
                },
                slots,
            );
    },
}) as unknown as GanttRoot;
