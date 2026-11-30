// The read counts (ground rule 2, Issue #28): a part reads its slice again only when a change can
// affect it (the engine's `affects`). A drag frame reads the dragged bar, its links, its ancestors'
// bars and the preview, never a scale cell's attributes nor another row's; a scroll step reads the
// collections and the parts entering the window. Counted on the engine's keys (only adapters read
// them) and the model's attribute and path keys (no feature reads them).
import type { GanttEngine, GanttFeatures, GanttModel } from "@fragiola/gantt";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createGanttRef, Gantt } from "../src";
import { DragPreview, drag } from "../src/drag";
import { host, large, link, row, scaleRow } from "./gantt";
import { part, pointer, scroll, settle } from "./interaction";

/** The model keys only adapters read. */
const ADAPTER_KEYS = new Set([
    "cell-attributes-by",
    "link-attributes-by",
    "link-path-by",
]);

interface Reads {
    keys: Record<string, number>;
    tasks: Set<string>;
    links: Set<string>;
}

/** Counts the adapters' reads of `engine` and `model` while `run` runs. */
function countReads(
    model: GanttModel<never, GanttFeatures>,
    engine: GanttEngine,
    run: () => void,
): Reads {
    const reads: Reads = { keys: {}, tasks: new Set(), links: new Set() };
    let depth = 0;
    const note = (key: string, payload: unknown) => {
        reads.keys[key] = (reads.keys[key] ?? 0) + 1;
        const p = (payload ?? {}) as { taskId?: string; linkId?: string };
        if (p.taskId) reads.tasks.add(p.taskId);
        if (p.linkId) reads.links.add(p.linkId);
    };
    const wrap = <O extends { get: (...args: never[]) => unknown }>(
        of: O,
        counted: (key: string) => boolean,
    ) => {
        const get = of.get;
        of.get = ((key: string, payload?: unknown) => {
            if (depth === 0 && counted(key)) note(key, payload);
            depth++;
            try {
                return (get as (k: string, p?: unknown) => unknown).call(
                    of,
                    key,
                    payload,
                );
            } finally {
                depth--;
            }
        }) as O["get"];
        return () => {
            of.get = get;
        };
    };
    const stops = [
        wrap(engine, () => true),
        wrap(model, (key) => ADAPTER_KEYS.has(key)),
    ];
    try {
        run();
    } finally {
        for (const stop of stops) stop();
    }
    return reads;
}

/** A chart of `model` with the drag preview, and its engine. */
function mount(model: GanttModel<never, GanttFeatures>) {
    const ref = createGanttRef<never, GanttFeatures>();
    const { container } = render(
        <Gantt.Root model={model} host={host} ganttRef={ref}>
            <Gantt.Scale>{scaleRow}</Gantt.Scale>
            <Gantt.Rows>{row}</Gantt.Rows>
            <Gantt.Links>{link}</Gantt.Links>
            <DragPreview />
        </Gantt.Root>,
    );
    settle();
    const root = container.querySelector(
        '[data-gantt-part="root"]',
    ) as HTMLElement;
    return { root, engine: ref.current?.engine as unknown as GanttEngine };
}

describe("read counts", () => {
    it("a drag frame reads only the dragged bar, its links and the preview", () => {
        const model = large(2000, [drag()]);
        const { root, engine } = mount(model);
        // t5 starts on 2026-01-06 (150 px into the axis, at x 350)
        const bar = part(root, "t5", "bar");
        pointer("pointerdown", bar, 355, 40 + 5 * 32 + 10);
        pointer("pointermove", root, 395, 40 + 5 * 32 + 10);
        for (let i = 2; i <= 6; i++) {
            const reads = countReads(model, engine, () =>
                pointer("pointermove", root, 355 + i * 30, 40 + 5 * 32 + 10),
            );
            // the dragged bar, its two links (re-rendered: each reads its slices) and the
            // preview: no other task, no row, no scale cell, no collection
            expect([...reads.tasks]).toEqual(["t5"]);
            expect([...reads.links].sort()).toEqual(["l5", "l6"]);
            expect(Object.keys(reads.keys).sort()).toEqual([
                "bar-attributes-by",
                "drag-preview",
                "link-attributes-by",
                "link-path-by",
                "viewport",
            ]);
            expect(reads.keys["bar-attributes-by"]).toBeLessThanOrEqual(2);
            expect(reads.keys["drag-preview"]).toBeLessThanOrEqual(10);
        }
        pointer("pointerup", root, 535, 40 + 5 * 32 + 10);
        expect(model.get("task-by", { id: "t5" })?.start).not.toBe(
            "2026-01-06",
        );
    });

    it("a scroll step reads the collections and the parts entering the window only", () => {
        const model = large(2000);
        const { root, engine } = mount(model);
        const ids = () =>
            new Set(
                [...root.querySelectorAll('[data-gantt-part="row"]')].map(
                    (el) => el.getAttribute("data-task-id") as string,
                ),
            );
        const before = ids();
        const reads = countReads(model, engine, () => scroll(root, 0, 320));
        const entering = [...ids()].filter((id) => !before.has(id));
        expect(entering).toHaveLength(10);
        expect([...reads.tasks].sort()).toEqual(entering.sort());
        // a vertical scroll brings no scale cell: none is read
        expect(reads.keys["cell-attributes-by"]).toBeUndefined();
        // the links entering: one per row entering (each row's link to the next)
        expect(reads.links.size).toBeLessThanOrEqual(entering.length + 1);
        expect(reads.keys["visible-rows"]).toBeGreaterThan(0);
    });
});
