// `Gantt.Root` (D11, D12): the chart's one scroll container and its treegrid. It takes a model (or
// creates one from its props), creates the model's engine and attaches it to its element, and
// gives its parts the context they read their slices from.
import {
    type AnyTypes,
    type CreateId,
    createGanttEngine,
    createGanttModel,
    type EngineEvent,
    type EngineHost,
    type GanttDocumentInput,
    type GanttFeature,
    type GanttFeatures,
    type GanttModel,
    type GanttTypes,
} from "@fragiola/gantt";
import * as React from "react";
import {
    type AnyGanttEngine,
    type AnyGanttModel,
    GanttContext,
    type GanttContextValue,
} from "../context";
import {
    flagsOf,
    reactAttributes,
    sameValue,
    useSlice,
} from "../hooks/use-gantt-value";
import { createGanttStore } from "../store/gantt-store";
import { type DivPrimitiveProps, useRender } from "../utils/render";
import { type GanttRef, setGanttRef } from "./gantt-ref";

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

/** The controlled props of `selection()` (its `rootProps`): `selected` and its change. */
export interface RootSelectionProps {
    /** controlled selection: a new list runs `selection.set` */
    selected?: readonly string[] | undefined;
    /** called with the selected task ids after every change */
    onSelectedChange?: ((taskIds: readonly string[]) => void) | undefined;
}

/** A feature's root props, present only when the feature is installed. */
export type RootFeatureProps<F> =
    "selection" extends Installed<F>
        ? RootSelectionProps
        : { selected?: never; onSelectedChange?: never };

export interface RootBaseProps<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> extends DivPrimitiveProps<RootState> {
    /**
     * the model: its middleware sees every command the chart runs, its listeners every change. A
     * new model creates a new engine, which keeps the scroll position. Give it, or let the root
     * create one from the props below (read once, at mount)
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
    /** a press on a task's row or bar that did not become a gesture */
    onTaskClick?: ((event: EventOf<"task-click">) => void) | undefined;
    /** a press on a link that did not become a gesture */
    onLinkClick?: ((event: EventOf<"link-click">) => void) | undefined;
    /** what a keyboard gesture did, for the app's own live region */
    onAnnounce?: ((event: EventOf<"announce">) => void) | undefined;
    children?: React.ReactNode;
}

/** The props of `Gantt.Root`: a feature's own props compile only when it is installed. */
export type RootProps<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> = RootBaseProps<T, F> & RootFeatureProps<F>;

const EMPTY = { version: 1, tasks: [] } as const;

/** `useLayoutEffect` in a browser, nothing on the server (where it would warn). */
const useLayout =
    typeof document === "undefined" ? () => {} : React.useLayoutEffect;

/**
 * The chart: the treegrid and its one scroll container (the scale header, the rows and the links
 * inside it). Size it yourself (a height, or a flex item): it scrolls both ways.
 */
export function Root<
    T extends GanttTypes = AnyTypes,
    const F extends GanttFeatures = readonly [],
>(props: RootProps<T, F>): React.ReactElement {
    const {
        model: given,
        defaultDocument,
        features,
        now,
        createId,
        columns = 1,
        overscanRows,
        overscanInline,
        host,
        ganttRef,
        onTaskClick,
        onLinkClick,
        onAnnounce,
        selected,
        onSelectedChange,
        children,
        ...rest
    } = props as RootBaseProps & RootSelectionProps;
    const [own] = React.useState(() =>
        given
            ? undefined
            : createGanttModel(defaultDocument ?? EMPTY, {
                  ...(features && { features }),
                  ...(now && { now }),
                  ...(createId && { createId }),
              }),
    );
    const model = (given ?? own) as AnyGanttModel;
    const latest = React.useRef(props as RootBaseProps & RootSelectionProps);
    latest.current = props as RootBaseProps & RootSelectionProps;
    const last = React.useRef<AnyGanttEngine>(undefined);
    // the engine's options are read with each new model
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above
    const context = React.useMemo<GanttContextValue>(() => {
        const view = last.current?.get("viewport");
        const engine = createGanttEngine(model, {
            columns,
            ...(overscanRows !== undefined && { overscanRows }),
            ...(overscanInline !== undefined && { overscanInline }),
            ...(host && { host }),
            ...(view && {
                scroll: { inline: view.scrollInline, block: view.scrollBlock },
            }),
        }) as AnyGanttEngine;
        last.current = engine;
        return { model, engine, store: createGanttStore(model, engine) };
    }, [model]);
    const { engine } = context;

    useLayout(() => engine.adapter.configure({ columns }), [engine, columns]);
    useLayout(() => {
        if (!ganttRef) return;
        setGanttRef(ganttRef, { model, engine } as never);
        return () => setGanttRef(ganttRef, null);
    }, [ganttRef, model, engine]);
    React.useEffect(
        () =>
            engine.subscribe((event) => {
                const p = latest.current;
                if (event.type === "task-click") p.onTaskClick?.(event);
                else if (event.type === "link-click") p.onLinkClick?.(event);
                else if (event.type === "announce") p.onAnnounce?.(event);
            }),
        [engine],
    );
    // `selection()`'s controlled prop
    useLayout(() => {
        if (selected && !sameValue(selected, model.get("selected-task-ids"))) {
            model.run("selection.set", { taskIds: selected });
        }
    }, [model, selected]);
    const listens = onSelectedChange !== undefined;
    React.useEffect(() => {
        if (!listens) return;
        let was = model.get("selected-task-ids");
        return model.subscribe(() => {
            const next = model.get("selected-task-ids");
            if (next !== was) {
                was = next;
                latest.current.onSelectedChange?.(next);
            }
        });
    }, [model, listens]);

    const attach = React.useCallback(
        (element: HTMLElement | null) => {
            if (!element) return;
            engine.adapter.attach(element);
            return () => engine.adapter.detach();
        },
        [engine],
    );
    const attributes = useSlice(
        context,
        () => engine.get("root-attributes"),
        "model",
    );
    const rtl = useSlice(context, () => engine.is("rtl"), "model");
    const state = { readonly: false, ...flagsOf(attributes), rtl } as RootState;
    const element = useRender("div", rest, state, {
        props: { ...reactAttributes(attributes), children },
        style: { position: "relative", overflow: "auto" },
        ref: attach as React.Ref<Element>,
    });
    return (
        <GanttContext.Provider value={context}>{element}</GanttContext.Provider>
    );
}
