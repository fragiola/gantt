// The read counts (ground rule 2, Issue #28), packages/react's and packages/vue's: a part reads its
// slice again only when a change can affect it (the core's `affects`). A drag frame reads the
// dragged bar, its links and the preview, never a scale cell's attributes nor another row's; a
// scroll step reads the collections and the parts entering the window. Counted on the engine's
// keys (only adapters read them) and the model's attribute and path keys (no feature reads them).
import { Component, input, signal } from "@angular/core";
import type { GanttEngine, GanttFeatures, GanttModel } from "@fragiola/gantt";
import { describe, expect, it } from "vitest";
import { drag, GanttDragPreviewDirective } from "../drag/public-api";
import { createGanttRef, GANTT } from "../src/public-api";
import { host, large, PARTS } from "./gantt";
import { part, pointer, render, scroll, settle } from "./interaction";

@Component({
    imports: [GANTT, GanttDragPreviewDirective],
    template: `<p>{{ status() }}</p><div [ganttRoot]="model()" [host]="host" [ganttRef]="ref">${PARTS}<div *ganttDragPreview></div></div>`,
})
class Counted {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly host = host;
    readonly ref = createGanttRef<never, GanttFeatures>();
    /** app state outside the chart */
    readonly status = signal("");
}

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
async function countReads(
    model: GanttModel<never, GanttFeatures>,
    engine: GanttEngine,
    run: () => Promise<void>,
): Promise<Reads> {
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
        await run();
    } finally {
        for (const stop of stops) stop();
    }
    return reads;
}

async function mountedWithFixture(model: GanttModel<never, GanttFeatures>) {
    const { root, component, fixture } = await render(Counted, { model });
    return {
        root,
        fixture,
        engine: component.ref.current?.engine as unknown as GanttEngine,
    };
}

async function mounted(model: GanttModel<never, GanttFeatures>) {
    const { root, component } = await render(Counted, { model });
    return {
        root,
        engine: component.ref.current?.engine as unknown as GanttEngine,
    };
}

describe("read counts", () => {
    it("a drag frame reads only the dragged bar, its links and the preview", async () => {
        const model = large(2000, [drag()]);
        const { root, engine } = await mounted(model);
        // t5 starts on 2026-01-06 (150 px into the axis, at x 350)
        const y = 40 + 5 * 32 + 10;
        await pointer("pointerdown", part(root, "t5", "bar"), 355, y);
        await pointer("pointermove", root, 395, y);
        for (let i = 2; i <= 6; i++) {
            const reads = await countReads(model, engine, () =>
                pointer("pointermove", root, 355 + i * 30, y),
            );
            // the dragged bar, its links' live paths and the preview: no other task, no row, no
            // scale cell, no collection
            expect([...reads.tasks]).toEqual(["t5"]);
            expect(reads.links.size).toBe(0);
            expect(Object.keys(reads.keys).sort()).toEqual([
                "bar-attributes-by",
                "drag-preview",
                // the preview's place, which follows its value
                "viewport",
            ]);
            expect(reads.keys["drag-preview"]).toBeLessThanOrEqual(6);
        }
        await pointer("pointerup", root, 535, y);
        expect(model.get("task-by", { id: "t5" })?.start).not.toBe(
            "2026-01-06",
        );
    });

    it("a scroll step reads the collections and the parts entering the window only", async () => {
        const model = large(2000);
        const { root, engine } = await mounted(model);
        const ids = () =>
            new Set(
                [...root.querySelectorAll('[data-gantt-part="row"]')].map(
                    (el) => el.getAttribute("data-task-id") as string,
                ),
            );
        const before = ids();
        const reads = await countReads(model, engine, () =>
            scroll(root, 0, 320),
        );
        const entering = [...ids()].filter((id) => !before.has(id));
        expect(entering).toHaveLength(10);
        expect([...reads.tasks].sort()).toEqual(entering.sort());
        // a vertical scroll brings no scale cell: none is read
        expect(reads.keys["cell-attributes-by"]).toBeUndefined();
        expect(reads.links.size).toBeLessThanOrEqual(entering.length + 1);
        expect(reads.keys["visible-rows"]).toBeGreaterThan(0);
    });

    it("a check of the app's template reads no slice", async () => {
        const model = large(2000);
        const { engine, fixture } = await mountedWithFixture(model);
        const reads = await countReads(model, engine, async () => {
            fixture.componentInstance.status.set("saved");
            await settle();
        });
        expect(
            (fixture.nativeElement as HTMLElement).querySelector("p")
                ?.textContent,
        ).toBe("saved");
        expect(reads.keys).toEqual({});
    });
});
