// The render-count and DOM-count tests (ground rule 2), the same cases as packages/react's and
// packages/vue's, counted on what Angular does: the views it checks (a probe per template: a row,
// a bar, a link, a scale cell, a preview) and the elements it writes (a `MutationObserver` over
// the chart). A drag frame checks only the dragged bar's and its summary's views and the preview's,
// and writes only them and their link; one `task.update` checks only that row's view; a scroll
// checks only the rows entering the window; app state outside the chart checks none of its views,
// app state a row's template reads checks every row (never stale). The stress chart's DOM stays
// bounded by the viewport plus the overscan, whatever the project's size.
import { Component, input, signal, untracked } from "@angular/core";
import type { GanttFeatures, GanttModel } from "@fragiola/gantt";
import { describe, expect, it } from "vitest";
import { drag, GanttDragPreviewDirective } from "../drag/public-api";
import { GANTT } from "../src/public-api";
import { Chart, host, large, project } from "./gantt";
import { part, pointer, render, scroll, settle } from "./interaction";

/** The views checked, by kind. */
type Counts = Map<string, number>;

@Component({
    imports: [GANTT, GanttDragPreviewDirective],
    template: `
        <p>{{ probe("app") }}{{ status() }}</p>
        <div [ganttRoot]="model()" [host]="host">
            <div ganttScale>
                <ng-template ganttScaleItem let-index="index">
                    <div [ganttScaleRow]="index">
                        <ng-template ganttScaleRowItem let-cell>
                            <div [ganttScaleCell]="cell" [attr.data-probe]="probe('scale-cell')"></div>
                        </ng-template>
                    </div>
                </ng-template>
            </div>
            <div ganttRows>
                <ng-template ganttRowsItem let-task>
                    <div ganttRow [attr.data-probe]="probe('row')" [attr.data-progress]="task.progress">
                        <div ganttCell>{{ label() }}</div>
                        <div ganttTimelineCell>
                            <div *ganttBar="let bar" [attr.data-probe]="probe('bar')" [attr.data-at]="bar.inlineStart">
                                <div ganttProgress></div>
                            </div>
                        </div>
                    </div>
                </ng-template>
            </div>
            <svg ganttLinks>
                <ng-template ganttLinksItem let-linkId>
                    <svg:path [ganttLink]="linkId" [attr.data-probe]="probe('link')" />
                </ng-template>
            </svg>
            <div *ganttDragPreview="let preview" [attr.data-probe]="probe('preview')">{{ preview.preview.start }}</div>
        </div>`,
})
class Probed {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly counts = input.required<Counts>();
    readonly host = host;
    /** app state outside the chart */
    readonly status = signal("");
    /** app state a row's template shows */
    readonly label = signal("");

    /** counts a check of the view it is in; renders nothing */
    probe(kind: string): string {
        untracked(() => {
            const counts = this.counts();
            counts.set(kind, (counts.get(kind) ?? 0) + 1);
        });
        return "";
    }
}

/** The parts Angular wrote while `run` ran (an attribute, a style, a child), by part and task. */
async function writes(
    root: HTMLElement,
    run: () => Promise<void>,
): Promise<Set<string>> {
    const written = new Set<string>();
    const observer = new MutationObserver((records) => {
        for (const record of records) {
            const target = record.target;
            const element =
                target.nodeType === 1
                    ? (target as Element)
                    : (target.parentElement as Element);
            const owner = element.closest("[data-gantt-part]") ?? element;
            const name = owner.getAttribute("data-gantt-part");
            const id =
                owner.getAttribute("data-task-id") ??
                owner.getAttribute("data-link-id") ??
                "";
            written.add(`${name} ${id}`.trim());
        }
    });
    observer.observe(root, {
        subtree: true,
        attributes: true,
        childList: true,
        characterData: true,
    });
    await run();
    observer.takeRecords();
    observer.disconnect();
    return written;
}

/** The client point of a day in row `index` (the root at 0, the list 200 wide, scrolled 1100 px). */
function at(
    model: GanttModel<never, GanttFeatures>,
    day: string,
    index: number,
) {
    const axis = model.get("axis");
    const x =
        Math.round(
            (Date.parse(`${day}T00:00:00Z`) - axis.start) * axis.pxPerMs,
        ) +
        200 -
        1100;
    return [x, 40 + index * 32 + 10] as const;
}

describe("render counts", () => {
    it("a drag frame checks and writes only the dragged bar, its link, its summary's bar and the preview", async () => {
        const counts: Counts = new Map();
        const model = project([drag()]);
        const { root } = await render(Probed, { model, counts });
        await scroll(root, 1100, 0);
        const [x, y] = at(model, "2026-12-01", 1);
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        // the gesture starts: the dragged bar gets its `data-dragging`
        await pointer("pointermove", root, x + 45, y);
        for (let i = 2; i <= 6; i++) {
            counts.clear();
            const written = await writes(root, () =>
                pointer("pointermove", root, x + 5 + i * 40, y),
            );
            // the task's bar and its summary's (they read their state), and the preview
            expect(Object.fromEntries(counts)).toEqual({ bar: 2, preview: 1 });
            expect([...written].sort()).toEqual([
                "bar a",
                "bar p",
                "drag-preview a",
                "link l1",
            ]);
        }
        counts.clear();
        await pointer("pointerup", root, x + 245, y);
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-07");
        expect(counts.get("row") ?? 0).toBeLessThanOrEqual(2);
        expect(counts.get("scale-cell")).toBeUndefined();
    });

    it("one task.update checks only that row's view", async () => {
        const counts: Counts = new Map();
        const model = project();
        const { root } = await render(Probed, { model, counts });
        counts.clear();
        const written = await writes(root, async () => {
            model.run("task.update", {
                taskId: "b",
                fields: { progress: 0.5 },
            });
            await settle();
        });
        // the row reads its task, and its bar's state holds the task
        expect(Object.fromEntries(counts)).toEqual({ bar: 1, row: 1 });
        expect([...written].sort()).toEqual(["progress", "row b"]);
    });

    it("a scroll checks only the rows entering the window", async () => {
        const counts: Counts = new Map();
        const { root } = await render(Probed, { model: large(2000), counts });
        const ids = () =>
            [...root.querySelectorAll('[data-gantt-part="row"]')].map((el) =>
                el.getAttribute("data-task-id"),
            );
        const before = new Set(ids());
        counts.clear();
        // ten rows down
        await scroll(root, 0, 320);
        const entering = ids().filter((id) => !before.has(id)).length;
        expect(entering).toBe(10);
        expect(counts.get("row")).toBe(entering);
        expect(counts.get("bar")).toBe(entering);
        expect(counts.get("link") ?? 0).toBeLessThanOrEqual(entering);
    });

    it("a check of the app's template checks the window's views and writes nothing; app state a row reads is never stale", async () => {
        const counts: Counts = new Map();
        const model = project();
        const { component, root } = await render(Probed, { model, counts });
        counts.clear();
        const written = await writes(root, async () => {
            component.status.set("saved");
            await settle();
        });
        // the views of the template that was checked, as its embedded views would be (Calendar's
        // rule): bounded by the window, and no part reads or writes anything
        expect(counts.get("app")).toBe(1);
        expect(counts.get("row")).toBe(4);
        expect(written.size).toBe(0);
        counts.clear();
        await writes(root, async () => {
            component.label.set("!");
            await settle();
        });
        expect(counts.get("row")).toBe(4);
        expect(
            root.querySelector('[data-gantt-part="cell"]')?.textContent,
        ).toBe("!");
    });
});

describe("DOM count", () => {
    it("the stress chart's DOM stays bounded by the viewport plus the overscan", async () => {
        const { root } = await render(Chart, { model: large(10_000) });
        const counts = () => ({
            rows: root.querySelectorAll('[data-gantt-part="row"]').length,
            links: root.querySelectorAll('[data-gantt-part="link"]').length,
            cells: root.querySelectorAll('[data-gantt-part="scale-cell"]')
                .length,
            elements: root.querySelectorAll("*").length,
        });
        // 400 px tall less a 40 px header: 12 rows of 32 px, and 4 of overscan on each side
        const bound = Math.ceil(360 / 32) + 8;
        for (const [inline, block] of [
            [0, 0],
            [3000, 32 * 4000],
            [6000, 32 * 9990],
            [1200, 32 * 120],
        ] as const) {
            await scroll(root, inline, block);
            const c = counts();
            expect(c.rows).toBeLessThanOrEqual(bound);
            expect(c.links).toBeLessThanOrEqual(bound + 1);
            // 800 px of axis and 200 of overscan each side, 30 px a day, plus the upper rows'
            expect(c.cells).toBeLessThanOrEqual(Math.ceil(1200 / 30) + 4);
            expect(c.elements).toBeLessThan(400);
        }
    });
});
