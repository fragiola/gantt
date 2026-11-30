// The engine's test harness (jsdom has no layout): a root scroller of a given size, rendered from
// the engine's keys the way an adapter will (a scale header, one row element per visible row with
// its list cells and its timeline cell holding the bar and its handles, a links layer), with the
// sizes jsdom cannot measure stubbed, and an injected host whose frames and timers run on demand.
import {
    createGanttEngine,
    type GanttEngine,
    type GanttEngineOptions,
} from "../../src/engine/gantt-engine";
import type { GanttFeature } from "../../src/features/define-feature";
import {
    createGanttModel,
    type GanttDocumentInput,
} from "../../src/model/gantt-model";
import type { GanttModel } from "../../src/model/types";
import { NOW } from "../fixture";

export interface Mounted {
    readonly model: GanttModel;
    readonly engine: GanttEngine;
    readonly root: HTMLElement;
    /** runs the queued frames (and the frames they queue) */
    flush(): void;
    /** the pending timers, run with `run` */
    readonly timers: { ms: number; run: () => void; stopped: boolean }[];
    /** the element of a part of a task (`bar`, `row`, `cell`, `timeline-cell`, a handle) */
    part(taskId: string, part: string, extra?: string): HTMLElement;
    key(key: string, init?: KeyboardEventInit, target?: Element): KeyboardEvent;
    pointer(
        type: string,
        target: Element,
        x: number,
        y: number,
        init?: Partial<PointerEventInit>,
    ): void;
    /** the client point of a time and a row, in the timeline */
    at(time: string, row: number): [number, number];
    renders: number;
    /** skips the harness's renders (a work-count test counts the engine's reads only) */
    paused: boolean;
    /** scrolls the scroller to inline and block offsets, as a user would */
    scroll(inline: number, block?: number): void;
    /** lays the timeline cells out after a list of `px` (a resizer), with no commit and no render */
    setList(px: number): void;
}

const roots: HTMLElement[] = [];

/** Removes every mounted root. */
export function unmountAll(): void {
    for (const root of roots.splice(0)) root.remove();
}

/** Mounts a chart of `json` with `features`, in a scroller of `width` × `height`. */
export function mount(
    json: GanttDocumentInput,
    {
        features = [],
        width = 800,
        height = 400,
        list = 200,
        header = 40,
        rtl = false,
        engine: engineOptions = {},
    }: {
        features?: readonly GanttFeature[];
        width?: number;
        height?: number;
        list?: number;
        header?: number;
        rtl?: boolean;
        engine?: GanttEngineOptions;
    } = {},
): Mounted {
    const model = createGanttModel(json, {
        features,
        now: () => NOW,
    }) as unknown as GanttModel;
    let frames: (() => void)[] = [];
    const timers: Mounted["timers"] = [];
    const engine = createGanttEngine(model, {
        ...engineOptions,
        host: {
            frame: (callback) => {
                frames.push(callback);
            },
            later(callback, ms) {
                const timer = { ms, run: callback, stopped: false };
                timers.push(timer);
                return () => {
                    timer.stopped = true;
                };
            },
            direction: () => (rtl ? "rtl" : "ltr"),
            ...engineOptions.host,
        },
    });
    const root = document.createElement("div");
    roots.push(root);
    document.body.append(root);
    Object.defineProperties(root, {
        clientWidth: { value: width },
        clientHeight: { value: height },
    });
    root.getBoundingClientRect = () =>
        ({
            left: 0,
            top: 0,
            right: width,
            bottom: height,
            width,
            height,
            x: 0,
            y: 0,
        }) as DOMRect;
    const set = (
        el: Element,
        rec: Readonly<Record<string, string>> | undefined,
    ) => {
        for (const [k, v] of Object.entries(rec ?? {})) el.setAttribute(k, v);
    };
    const mounted: Mounted = {
        model,
        engine: engine as unknown as GanttEngine,
        root,
        timers,
        renders: 0,
        paused: false,
        setList(px) {
            list = px;
        },
        scroll(inline, block = root.scrollTop) {
            root.scrollLeft = rtl ? -inline : inline;
            root.scrollTop = block;
            root.dispatchEvent(new Event("scroll"));
            mounted.flush();
        },
        flush() {
            for (let i = 0; i < 20 && frames.length; i++) {
                const run = frames;
                frames = [];
                for (const frame of run) frame();
            }
        },
        part(taskId, part, extra = "") {
            const el = root.querySelector(
                `[data-task-id="${taskId}"] [data-gantt-part="${part}"]${extra}, [data-gantt-part="${part}"][data-task-id="${taskId}"]${extra}`,
            );
            if (!el) throw new Error(`no ${part} of ${taskId}`);
            return el as HTMLElement;
        },
        key(key, init = {}, target = document.activeElement ?? root) {
            const event = new KeyboardEvent("keydown", {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            target.dispatchEvent(event);
            mounted.flush();
            return event;
        },
        pointer(type, target, x, y, init = {}) {
            target.dispatchEvent(
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    clientX: x,
                    clientY: y,
                    pointerId: 1,
                    pointerType: "mouse",
                    button: 0,
                    buttons: type === "pointerup" ? 0 : 1,
                    ...init,
                }),
            );
        },
        at(time, row) {
            const x = model.get("axis");
            const t = Date.parse(
                time.length === 10 ? `${time}T00:00:00Z` : time,
            );
            const inline =
                Math.round((t - x.start) * x.pxPerMs) +
                list -
                engine.get("viewport").scrollInline;
            const block =
                header +
                row * model.get("row-height") +
                10 -
                engine.get("viewport").scrollBlock;
            return [rtl ? width - inline : inline, block];
        },
    };
    const render = () => {
        if (mounted.paused) return;
        mounted.renders++;
        root.replaceChildren();
        set(root, engine.get("root-attributes"));
        const scale = document.createElement("div");
        scale.setAttribute("data-gantt-part", "scale");
        Object.defineProperty(scale, "offsetHeight", { value: header });
        root.append(scale);
        const links = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "svg",
        );
        links.setAttribute("data-gantt-part", "links");
        for (const id of engine.get("visible-links")) {
            const path = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path",
            );
            set(path, model.get("link-attributes-by", { linkId: id }));
            links.append(path);
        }
        root.append(links);
        const columns =
            Number(engine.get("root-attributes")["aria-colcount"]) - 1;
        for (const { row } of engine.get("visible-rows")) {
            const el = document.createElement("div");
            set(el, engine.get("row-attributes-by", { taskId: row.taskId }));
            for (let c = 0; c <= columns; c++) {
                const cell = document.createElement("div");
                set(
                    cell,
                    engine.get("gridcell-attributes-by", {
                        taskId: row.taskId,
                        column: c,
                    }),
                );
                if (c === columns) {
                    cell.getBoundingClientRect = () =>
                        ({
                            left: rtl ? 0 : list,
                            right: rtl ? width - list : width,
                            top: 0,
                            bottom: 0,
                        }) as DOMRect;
                    const bar = model.get("bar-by", { taskId: row.taskId });
                    if (bar) {
                        const b = document.createElement("div");
                        set(
                            b,
                            engine.get("bar-attributes-by", {
                                taskId: row.taskId,
                            }),
                        );
                        for (const [part, attr, value] of [
                            ["resize-handle", "data-edge", "start"],
                            ["resize-handle", "data-edge", "end"],
                            ["progress-handle", "", ""],
                            ["link-handle", "data-end", "start"],
                            ["link-handle", "data-end", "finish"],
                        ] as const) {
                            const h = document.createElement("div");
                            h.setAttribute("data-gantt-part", part);
                            if (attr) h.setAttribute(attr, value);
                            b.append(h);
                        }
                        cell.append(b);
                    }
                }
                el.append(cell);
            }
            root.append(el);
        }
        // an adapter keeps its elements; this harness rebuilds them: the focus goes back to its cell
        const focus = engine.get("focus");
        if (
            focus &&
            root.ownerDocument.activeElement === root.ownerDocument.body
        ) {
            const row = root.querySelector(
                `[data-gantt-part="row"][data-task-id="${focus.taskId}"]`,
            );
            (row?.children[focus.column] as HTMLElement | undefined)?.focus();
        }
    };
    engine.subscribe((event) => {
        if (event.type === "change") render();
    });
    model.subscribe(() => render());
    render();
    engine.adapter.attach(root);
    mounted.flush();
    render();
    return mounted;
}
