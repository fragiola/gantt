// The engine (D11, D12, D14, D25): binds a model to one root element on screen. It measures the
// scroller through its host (no global DOM), keeps the viewport and the virtual window, gives the
// visible rows, cells and links, owns the treegrid's roving focus and keys, and hands presses, taps
// and the wheel to the features' engine parts. It changes the model only by running commands.

import { stable } from "../attributes/attributes";
import { fail, ok } from "../commands/define";
import type { CommandResult } from "../commands/types";
import { DAY } from "../dates/plain-date";
import { toInstant, toWallClock } from "../dates/zone";
import type { AnyTypes, GanttTypes } from "../document/types";
import type { Attributes } from "../features/define-feature";
import { composedOf } from "../features/registry";
import type { FeatureKeysOf } from "../features/types";
import { modelQueries } from "../model/gantt-model";
import type { GanttFeatures, GanttModel } from "../model/types";
import { tOf, xOf } from "../scale/axis";
import type { ScaleCell } from "../scale/cells";
import type { Row } from "../state/derived";
import { freeze } from "../state/state";
import {
    type EngineHost,
    hostOf,
    type ResizeObserverConstructor,
} from "./host";
import { keyMove } from "./keys";
import { mirror } from "./structural-style";
import type {
    EngineEvent,
    EngineKit,
    Focus,
    GanttWindow,
    Gesture,
    PartTarget,
    ViewChange,
    Viewport,
    VisibleRow,
} from "./types";

/** Options of {@link createGanttEngine}. */
export interface GanttEngineOptions {
    /** the host's members to use instead of the root's window's (tests) */
    readonly host?: Partial<EngineHost>;
    /** rows rendered beyond each edge of the viewport (default 4) */
    readonly overscanRows?: number;
    /** pixels of time rendered beyond each edge (default 200) */
    readonly overscanInline?: number;
    /** the task list's column count (default 1) */
    readonly columns?: number;
    /** the scroll offsets to start from (a replaced model's engine keeps its place) */
    readonly scroll?: { readonly inline: number; readonly block: number };
}

/** The engine's `get` keys. */
export interface EngineQueries {
    viewport: { payload: undefined; result: Viewport };
    window: { payload: undefined; result: GanttWindow };
    "visible-rows": { payload: undefined; result: readonly VisibleRow[] };
    "visible-cells": {
        payload: undefined;
        result: readonly (readonly ScaleCell[])[];
    };
    "visible-links": { payload: undefined; result: readonly string[] };
    focus: { payload: undefined; result: Focus | undefined };
    "row-attributes-by": {
        payload: { readonly taskId: string };
        result: Readonly<Record<string, string>> | undefined;
    };
    "bar-attributes-by": {
        payload: { readonly taskId: string };
        result: Readonly<Record<string, string>> | undefined;
    };
    "gridcell-attributes-by": {
        payload: { readonly taskId: string; readonly column: number };
        result: Readonly<Record<string, string>>;
    };
    "root-attributes": {
        payload: undefined;
        result: Readonly<Record<string, string>>;
    };
    /** the links layer's structural transform: its RTL mirror */
    "links-transform": { payload: undefined; result: string };
}

/** The engine's actions. */
export interface EngineActions {
    "scroll-to": { readonly taskId?: string; readonly date?: string };
    "focus-task": { readonly taskId: string; readonly column?: number };
}

/** What only an adapter calls. */
export interface EngineAdapter {
    attach(root: HTMLElement): void;
    detach(): void;
    configure(options: { readonly columns?: number }): void;
}

type Entry = { payload: unknown; result: unknown };
type QueriesOf<F> = EngineQueries & FeatureKeysOf<GanttTypes, F, "engineGet">;
type Args<P> = [P] extends [undefined] ? [] : [payload: P];
type R<M, K extends keyof M> = M[K] extends Entry ? M[K]["result"] : never;
type P<M, K extends keyof M> = M[K] extends Entry ? M[K]["payload"] : never;

/** The engine: one chart on screen, with the same verbs as the model. */
export interface GanttEngine<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = GanttFeatures,
> {
    readonly model: GanttModel<T, F>;
    /** a screen action, never a command */
    run<A extends keyof EngineActions>(
        action: A,
        payload: EngineActions[A],
    ): CommandResult;
    can<A extends keyof EngineActions>(
        action: A,
        payload: EngineActions[A],
    ): boolean;
    check<A extends keyof EngineActions>(
        action: A,
        payload: EngineActions[A],
    ): CommandResult;
    get<K extends keyof QueriesOf<F> & string>(
        key: K,
        ...payload: Args<P<QueriesOf<F>, K>>
    ): R<QueriesOf<F>, K>;
    is(
        key: "task-focused" | "rtl",
        payload?: { readonly taskId: string },
    ): boolean;
    /** listens to the engine's events (view changes, taps, announcements) */
    subscribe(listener: (event: EngineEvent) => void): () => void;
    readonly adapter: EngineAdapter;
}

const PART = "data-gantt-part";
const CELLS = `[${PART}="cell"],[${PART}="timeline-cell"]`;

/** Creates the engine of one chart on screen, for a model (and its features). */
export function createGanttEngine<
    T extends GanttTypes = AnyTypes,
    const F extends GanttFeatures = GanttFeatures,
>(
    model: GanttModel<T, F>,
    options: GanttEngineOptions = {},
): GanttEngine<T, F> {
    const q = modelQueries(model);
    const m = model as unknown as GanttModel<GanttTypes>;
    const listeners = new Set<(event: EngineEvent) => void>();
    const shared = new Map<string, unknown>();
    const detaching = new Set<() => void>();
    const kept = new Map<string, Attributes>();
    let root: HTMLElement | undefined;
    let host: EngineHost | undefined;
    let columns = options.columns ?? 1;
    let rtl = false;
    let focus: Focus | undefined;
    let view: Viewport = {
        scrollInline: options.scroll?.inline ?? 0,
        scrollBlock: options.scroll?.block ?? 0,
        width: 0,
        height: 0,
        header: 0,
        list: 0,
    };
    let framed = false;
    let swallow = false;
    let rect: DOMRect | undefined;
    let win: GanttWindow | undefined;
    let visible:
        | [GanttWindow, readonly Row[], Focus | undefined, VisibleRow[]]
        | undefined;
    let cleanup: (() => void)[] = [];
    let observer: InstanceType<ResizeObserverConstructor> | undefined;
    let watched: Element[] = [];
    /** 0: no resize this frame; 1: measured in this frame; 2: another came, measured next frame */
    let resized = 0;
    const rowsAhead = options.overscanRows ?? 4;
    const pxAhead = options.overscanInline ?? 200;

    const emit = (event: EngineEvent) => {
        for (const listener of [...listeners]) listener(event);
    };
    const changed = (view?: ViewChange) =>
        emit(view ? { type: "change", view } : { type: "change" });
    const frame = (callback: () => void) => {
        if (host) host.frame(callback);
        else callback();
    };
    const rows = () => m.get("rows");
    const axis = () => m.get("axis");
    const rowHeight = () => m.get("row-height");
    const indexOf = (taskId: string) => m.get("row-index-by", { taskId });
    const keep = (key: string, rec: Record<string, string>) =>
        stable(kept, key, rec);

    /** Reads the scroller's offsets, and on `full` its sizes (on attach, a resize, a commit). */
    const measure = (full?: boolean) => {
        if (!root) return;
        const next = {
            ...view,
            scrollInline: Math.abs(root.scrollLeft),
            scrollBlock: root.scrollTop,
        };
        const wasRtl = rtl;
        if (full) {
            rtl = host?.direction(root) === "rtl";
            next.width = root.clientWidth;
            next.height = root.clientHeight;
            next.header =
                (root.querySelector(`[${PART}="scale"]`) as HTMLElement | null)
                    ?.offsetHeight ?? 0;
            const cell = root.querySelector(`[${PART}="timeline-cell"]`);
            if (cell) {
                const a = root.getBoundingClientRect();
                const b = cell.getBoundingClientRect();
                next.list =
                    (rtl ? a.right - b.right : b.left - a.left) +
                    next.scrollInline;
            }
            const links = root.querySelector(
                `[${PART}="links"]`,
            ) as SVGElement | null;
            if (links) mirror(links, rtl);
        }
        watch();
        const sized =
            next.width !== view.width ||
            next.height !== view.height ||
            next.header !== view.header ||
            next.list !== view.list;
        if (
            sized ||
            rtl !== wasRtl ||
            next.scrollInline !== view.scrollInline ||
            next.scrollBlock !== view.scrollBlock
        ) {
            view = freeze(next);
            // a new reading direction reaches every part
            changed(
                rtl === wasRtl
                    ? { window: true, ...(sized && { layout: true }) }
                    : undefined,
            );
        }
    };
    /**
     * Observes what places the timeline: the list cells and the timeline cell of one rendered row
     * (a resizer, a display mode), with the root's observer; another row once that one has left the
     * DOM. No layout read: `isConnected` and a selector.
     */
    const watch = () => {
        if (!observer || !root) return;
        // the same row with the same cells (a cell the app adds is watched too)
        const row = watched[0]?.isConnected
            ? watched[0].closest(`[${PART}="row"]`)
            : root.querySelector(`[${PART}="row"]`);
        const cells = [...(row?.querySelectorAll(CELLS) ?? [])];
        if (
            cells.length === watched.length &&
            cells.every((el, i) => el === watched[i])
        )
            return;
        for (const el of watched) observer.unobserve(el);
        watched = cells;
        for (const el of watched) observer.observe(el);
    };
    /** A resize of the root or of a watched cell: one full measure per frame. */
    const onResize = () => {
        if (resized) {
            resized = 2;
            return;
        }
        resized = 1;
        measure(true);
        frame(() => {
            const again = resized === 2;
            resized = 0;
            if (again) measure(true);
        });
    };

    let seen: unknown[] = [];
    const windowOf = (): GanttWindow => {
        const h = rowHeight();
        const a = axis();
        const inputs = [view, a, h, rows().length];
        // the same view, axis and rows: the same window (a part's read is never a computation)
        if (win && inputs.every((x, i) => x === seen[i])) return win;
        seen = inputs;
        const next = {
            rowStart: Math.max(0, Math.floor(view.scrollBlock / h) - rowsAhead),
            rowEnd: Math.min(
                rows().length,
                Math.ceil((view.scrollBlock + view.height - view.header) / h) +
                    rowsAhead,
            ),
            timeStart: tOf(a, Math.max(0, view.scrollInline - pxAhead)),
            timeEnd: tOf(
                a,
                Math.min(
                    a.width,
                    view.scrollInline + view.width - view.list + pxAhead,
                ),
            ),
        };
        if (JSON.stringify(next) !== JSON.stringify(win)) win = freeze(next);
        return win as GanttWindow;
    };

    /** The focus moves: the parts of the task it leaves, of the one it takes, of the first row (its tab stop before any focus). */
    const refocus = (next: Focus) => {
        const tasks = [next.taskId, rows()[0]?.taskId ?? ""];
        if (focus) tasks.push(focus.taskId);
        focus = next;
        changed({ focus: true, tasks });
    };
    const setFocus = (taskId: string, column = focus?.column ?? 0) => {
        refocus({ taskId, column: Math.max(0, Math.min(columns, column)) });
        const top = indexOf(taskId) * rowHeight();
        const inner = view.height - view.header;
        if (root && top >= 0) {
            if (top < view.scrollBlock) root.scrollTop = top;
            else if (top + rowHeight() > view.scrollBlock + inner) {
                root.scrollTop = top + rowHeight() - inner;
            }
        }
        frame(() => {
            const row = root?.querySelector(
                `[${PART}="row"][data-task-id=${JSON.stringify(taskId)}]`,
            );
            (
                row?.querySelectorAll(CELLS)[focus?.column ?? 0] as
                    | HTMLElement
                    | undefined
            )?.focus();
        });
    };

    const target = (element: EventTarget | null): PartTarget | undefined => {
        const el = (element as Element | null)?.closest?.(`[${PART}]`);
        if (!el || !root?.contains(el)) return undefined;
        const attr = (name: string, of: Element | null | undefined = el) =>
            of?.getAttribute(name) ?? undefined;
        return {
            element: el,
            part: attr(PART) as string,
            taskId: attr("data-task-id", el.closest("[data-task-id]")),
            linkId: attr("data-link-id", el.closest("[data-link-id]")),
            edge: attr("data-edge") ?? attr("data-end"),
        } as PartTarget;
    };

    const kit: EngineKit = {
        model: m,
        root: () => root,
        viewport: () => view,
        axis,
        rowHeight,
        columns: () => columns,
        rtl: () => rtl,
        time: () => q.time(),
        parse: (text) => q.parse(text),
        focus: () => focus,
        setFocus,
        point(clientX, clientY) {
            const r = rect ?? { left: 0, right: 0, top: 0 };
            const x =
                (rtl ? r.right - clientX : clientX - r.left) +
                view.scrollInline -
                view.list;
            const y = clientY - r.top + view.scrollBlock - view.header;
            return {
                x,
                y,
                row: Math.floor(y / rowHeight()),
                time: tOf(axis(), x),
            };
        },
        target,
        scrollBy(inline, block) {
            if (!root) return;
            root.scrollLeft += rtl ? -inline : inline;
            root.scrollTop += block;
            measure();
        },
        changed,
        emit,
        frame,
        timeout: (callback, ms) =>
            host?.later(callback, ms) ?? (() => undefined),
        shared<V>(key: string, create: () => V) {
            if (!shared.has(key)) shared.set(key, create());
            return shared.get(key) as V;
        },
        onDetach(stop) {
            detaching.add(stop);
            return () => detaching.delete(stop);
        },
        swallow() {
            swallow = true;
        },
    };
    const parts = composedOf(model).list.flatMap(
        (feature) => feature.engine?.(kit) ?? [],
    );
    /** The first feature part whose hook takes an event (it prevents its default). */
    const take = (hook: "guardKeydown" | "keydown" | "wheel", event: Event) => {
        const taken = parts.some((part) =>
            (part[hook] as ((e: Event) => boolean) | undefined)?.(event),
        );
        if (taken) event.preventDefault();
        return taken;
    };

    const onKey = (event: KeyboardEvent) => {
        // typing in the app's own fields is theirs (E34)
        const el = event.target as HTMLElement;
        if (
            el.isContentEditable ||
            /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
        )
            return;
        if (take("guardKeydown", event) || take("keydown", event) || !focus)
            return;
        // in a right-to-left page Left and Right follow the reading order (APG)
        const key = rtl
            ? ({ ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" }[
                  event.key
              ] ?? event.key)
            : event.key;
        const move = keyMove(
            key,
            event.ctrlKey || event.metaKey,
            focus,
            rows(),
            indexOf(focus.taskId),
            columns,
            Math.max(
                1,
                Math.floor((view.height - view.header) / rowHeight()) - 1,
            ),
            (taskId) => m.is("task-expanded", { taskId }),
        );
        if (!move) return;
        event.preventDefault();
        if ("focus" in move) setFocus(move.focus.taskId, move.focus.column);
        else
            m.run("task.set-expanded", {
                taskId: move.expand,
                expanded: move.expanded,
            });
    };
    const onFocusIn = (event: FocusEvent) => {
        const t = target(event.target);
        const cells = [
            ...(t?.element
                .closest(`[${PART}="row"]`)
                ?.querySelectorAll(CELLS) ?? []),
        ];
        const column = t ? cells.indexOf(t.element) : -1;
        if (
            t?.taskId &&
            column >= 0 &&
            (focus?.taskId !== t.taskId || focus.column !== column)
        ) {
            refocus({ taskId: t.taskId, column });
        }
    };
    const onPointer = (event: PointerEvent) => {
        // a click a gesture's release did not produce is the user's
        swallow = false;
        rect = root?.getBoundingClientRect();
        const t = target(event.target);
        for (const part of t ? parts : []) {
            const gesture = part.press?.(event, t as PartTarget);
            if (gesture) {
                return (
                    shared.get("gestures") &&
                    (
                        shared.get("gestures") as {
                            start(e: PointerEvent, g: Gesture): void;
                        }
                    ).start(event, gesture)
                );
            }
        }
    };
    const onClick = (event: MouseEvent) => {
        const t = target(event.target);
        if (swallow || !t) {
            swallow = false;
            return;
        }
        if (t.part === "link" && t.linkId)
            emit({ type: "link-click", linkId: t.linkId, event });
        else if (t.taskId)
            emit({ type: "task-click", taskId: t.taskId, event });
        for (const part of parts) part.tap?.(event, t);
    };
    const onScroll = () => {
        if (!framed) {
            framed = true;
            frame(() => {
                framed = false;
                measure();
            });
        }
    };
    /** Refreshes "today" at the next midnight of the display zone (D25). */
    const midnight = () => {
        const zone = m.get("settings").timeZone;
        const now = q.now();
        cleanup.push(
            kit.timeout(
                () => {
                    changed();
                    midnight();
                },
                toInstant(
                    (Math.floor(toWallClock(now, zone) / DAY) + 1) * DAY,
                    zone,
                ) - now,
            ),
        );
    };
    /**
     * After a commit: a focus whose task lost its row (removed, or hidden by a collapse) moves to
     * its nearest ancestor with a row, or is dropped (the first row is the tab stop again), and the
     * scroll position survives a height change (the browser clamps it).
     */
    const onCommit = () => {
        if (focus && indexOf(focus.taskId) < 0) {
            let id = m.get("task-by", { id: focus.taskId })?.parentId;
            while (id !== undefined && indexOf(id) < 0)
                id = m.get("task-by", { id })?.parentId;
            if (id !== undefined) refocus({ taskId: id, column: focus.column });
            else {
                const tasks = [focus.taskId, rows()[0]?.taskId ?? ""];
                focus = undefined;
                changed({ focus: true, tasks });
            }
        }
        frame(() => {
            if (root && root.scrollTop !== view.scrollBlock)
                root.scrollTop = view.scrollBlock;
            measure(true);
        });
    };

    const engine: GanttEngine<T, F> = {
        model,
        run(action, payload) {
            const result = engine.check(action, payload);
            const p = payload as {
                taskId?: string;
                date?: string;
                column?: number;
            };
            if (!result.ok) return result;
            if (action === "focus-task") setFocus(p.taskId as string, p.column);
            else if (root) {
                if (p.taskId) root.scrollTop = indexOf(p.taskId) * rowHeight();
                const x = p.taskId
                    ? m.get("bar-by", { taskId: p.taskId })?.inlineStart
                    : xOf(axis(), q.parse(p.date as string));
                if (x !== undefined)
                    kit.scrollBy(Math.max(0, x - 24) - view.scrollInline, 0);
            }
            return result;
        },
        can: (action, payload) => engine.check(action, payload).ok,
        check(action, payload) {
            const p = (payload ?? {}) as { taskId?: string; date?: string };
            return p.taskId !== undefined && indexOf(p.taskId) < 0
                ? fail("not_found", `no visible task "${p.taskId}"`, "/taskId")
                : p.date !== undefined && Number.isNaN(q.parse(p.date))
                  ? fail("invalid_payload", "is not a date", "/date")
                  : action === "scroll-to" &&
                      p.taskId === undefined &&
                      p.date === undefined
                    ? fail("invalid_payload", "needs a taskId or a date")
                    : action === "scroll-to" || action === "focus-task"
                      ? ok({})
                      : fail("unknown_command", `unknown action "${action}"`);
        },
        get(key, ...payload) {
            const p = (payload[0] ?? {}) as { taskId: string; column: number };
            const w = windowOf();
            switch (key as keyof EngineQueries) {
                case "viewport":
                    return view as never;
                case "window":
                    return w as never;
                case "visible-rows": {
                    const list = rows();
                    if (
                        visible?.[0] !== w ||
                        visible[1] !== list ||
                        visible[2] !== focus
                    ) {
                        const out: VisibleRow[] = [];
                        for (let i = w.rowStart; i < w.rowEnd; i++)
                            out.push({ index: i, row: list[i] as Row });
                        // the focused row stays rendered when it scrolls out (a pinned row)
                        const at = focus ? indexOf(focus.taskId) : -1;
                        if (at >= 0 && (at < w.rowStart || at >= w.rowEnd)) {
                            out.push({ index: at, row: list[at] as Row });
                        }
                        visible = [w, list, focus, out];
                    }
                    return visible[3] as never;
                }
                case "visible-cells":
                    return m.get("scale-cells", {
                        from: w.timeStart,
                        to: w.timeEnd,
                    }) as never;
                case "visible-links":
                    return m.get("links-in-rows", {
                        from: w.rowStart,
                        to: w.rowEnd - 1,
                    }) as never;
                case "focus":
                    return focus as never;
                case "links-transform":
                    return (rtl ? "scaleX(-1)" : "") as never;
                case "gridcell-attributes-by": {
                    const first = rows()[0];
                    const tab =
                        focus ?? (first && { taskId: first.taskId, column: 0 });
                    const on =
                        tab?.taskId === p.taskId && tab.column === p.column;
                    const rec: Record<string, string> = {
                        [PART]: p.column < columns ? "cell" : "timeline-cell",
                        role: "gridcell",
                        "aria-colindex": String(p.column + 1),
                        tabindex: on ? "0" : "-1",
                    };
                    if (on && focus) rec["data-focused"] = "";
                    return keep(`c${p.taskId}|${p.column}`, rec) as never;
                }
                case "root-attributes":
                    return keep("r", {
                        ...m.get("root-attributes"),
                        "aria-colcount": String(columns + 1),
                    }) as never;
                case "row-attributes-by":
                case "bar-attributes-by": {
                    const base = m.get(key as "row-attributes-by", {
                        taskId: p.taskId,
                    });
                    if (!base) return undefined as never;
                    const rec: Record<string, string> = { ...base };
                    const row = key === "row-attributes-by";
                    if (row && focus?.taskId === p.taskId)
                        rec["data-focused"] = "";
                    for (const part of parts)
                        part.attributes?.[row ? "row" : "bar"]?.(rec, p.taskId);
                    return keep(key + p.taskId, rec) as never;
                }
            }
            const fn = parts.find((part) => part.get?.[key])?.get?.[key];
            return fn?.() as never;
        },
        is: (key, payload) =>
            key === "rtl" ? rtl : focus?.taskId === payload?.taskId,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        adapter: {
            attach(element) {
                engine.adapter.detach();
                root = element;
                host = hostOf(element, options.host);
                const on = (type: string, fn: (event: never) => unknown) => {
                    const listener = fn as unknown as EventListener;
                    element.addEventListener(
                        type,
                        listener,
                        type === "wheel" ? { passive: false } : undefined,
                    );
                    cleanup.push(() =>
                        element.removeEventListener(type, listener),
                    );
                };
                on("keydown", onKey);
                on("focusin", onFocusIn);
                on("pointerdown", onPointer);
                on("click", onClick);
                on("wheel", (event: WheelEvent) => take("wheel", event));
                on("scroll", onScroll);
                if (host.ResizeObserver) {
                    const ro = new host.ResizeObserver(onResize);
                    observer = ro;
                    ro.observe(element);
                    cleanup.push(() => {
                        ro.disconnect();
                        observer = undefined;
                        watched = [];
                    });
                }
                const { scrollInline, scrollBlock } = view;
                measure(true);
                frame(() => {
                    if (!root) return;
                    root.scrollTop = scrollBlock;
                    root.scrollLeft = rtl ? -scrollInline : scrollInline;
                    measure(true);
                });
                midnight();
                cleanup.push(model.subscribe(onCommit));
                for (const part of parts) part.attached?.(element);
            },
            detach() {
                for (const stop of [...detaching]) stop();
                for (const stop of cleanup) stop();
                cleanup = [];
                for (const part of parts) part.detached?.();
                root = undefined;
            },
            configure(next) {
                if (next.columns !== undefined && next.columns !== columns) {
                    columns = next.columns;
                    changed();
                    // the list's cells change with the columns: measured once they are rendered
                    frame(() => measure(true));
                }
            },
        },
    };
    return engine;
}
