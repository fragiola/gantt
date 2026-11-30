// The primitive contract in Angular (components/primitives.md#in-vue-and-angular), part by part,
// as packages/react's and packages/vue's: each part is a directive on the app's own element (its
// tag, its classes, its other attributes and its style stay the app's), the part's structural style
// wins over the app's, its state is a signal read through `exportAs` (or the template's `let-`
// for a structural part), `data-gantt-part` is on every element, and no part renders text.
import { Component, input } from "@angular/core";
import type { GanttFeatures, GanttModel } from "@fragiola/gantt";
import { describe, expect, it } from "vitest";
import { baselines, GanttBaselineDirective } from "../baselines/public-api";
import {
    drag,
    GanttDragPreviewDirective,
    GanttProgressHandleDirective,
    GanttResizeHandleDirective,
} from "../drag/public-api";
import {
    GanttLinkHandleDirective,
    GanttLinkPreviewDirective,
    linking,
} from "../linking/public-api";
import { GanttDropIndicatorDirective, reorder } from "../reorder/public-api";
import { GANTT } from "../src/public-api";
import { host, project } from "./gantt";
import { part, pointer, render, scroll } from "./interaction";

const FEATURES = [drag(), linking(), reorder(), baselines()] as const;

/** Every part on an element of the app's, with its class, a style and its state shown. */
@Component({
    imports: [
        GANTT,
        GanttResizeHandleDirective,
        GanttProgressHandleDirective,
        GanttDragPreviewDirective,
        GanttLinkHandleDirective,
        GanttLinkPreviewDirective,
        GanttDropIndicatorDirective,
        GanttBaselineDirective,
    ],
    template: `
        <section [ganttRoot]="model()" [host]="host" #gantt="ganttRoot" class="mine" style="color: red; position: static" id="chart" [attr.data-state]="gantt.state().readonly">
            <header ganttScale #scale="ganttScale" class="mine" style="color: red; position: static" [attr.data-state]="scale.state().rowCount">
                <ng-template ganttScaleItem let-index="index">
                    <ol [ganttScaleRow]="index" #row="ganttScaleRow" class="mine" style="color: red; position: static" [attr.data-state]="row.state()?.unit">
                        <ng-template ganttScaleRowItem let-cell>
                            <li [ganttScaleCell]="cell" #c="ganttScaleCell" class="mine" style="color: red; position: static" [attr.data-state]="c.state()?.cell?.unit"></li>
                        </ng-template>
                    </ol>
                </ng-template>
            </header>
            <main ganttRows #rows="ganttRows" class="mine" style="color: red; position: static" [attr.data-state]="rows.state().rowCount">
                <ng-template ganttRowsItem let-task>
                    <article ganttRow #r="ganttRow" class="mine" style="color: red; position: static" [attr.data-state]="r.state().level">
                        <p ganttCell #c="ganttCell" class="mine" style="color: red; position: static" [attr.data-state]="c.state().column">
                            <b ganttToggle #t="ganttToggle" class="mine" style="color: red" [attr.data-state]="t.state().expandable"></b>
                        </p>
                        <aside ganttTimelineCell #tc="ganttTimelineCell" class="mine" style="color: red; position: static" [attr.data-state]="tc.state().column">
                            <span *ganttBaseline="let baseline" class="mine" style="color: red; position: static" [attr.data-state]="baseline.width"></span>
                            <figure *ganttBar="let bar" class="mine" style="color: red; position: static" [attr.data-state]="bar.width">
                                <i ganttProgress #p="ganttProgress" class="mine" style="color: red" [attr.data-state]="p.state().progress"></i>
                                <i [ganttResizeHandle]="'end'" #h="ganttResizeHandle" class="mine" style="color: red" [attr.data-state]="h.state().edge"></i>
                                <i ganttProgressHandle class="mine" style="color: red" data-state="none"></i>
                                <i [ganttLinkHandle]="'finish'" #l="ganttLinkHandle" class="mine" style="color: red" [attr.data-state]="l.state().end"></i>
                            </figure>
                        </aside>
                    </article>
                </ng-template>
            </main>
            <svg ganttLinks #links="ganttLinks" class="mine" style="color: red; position: static" [attr.data-state]="links.state().linkCount">
                <ng-template ganttLinksItem let-linkId>
                    <svg:path *ganttLink="linkId; let link" class="mine" style="color: red" [attr.data-state]="link.type" />
                </ng-template>
            </svg>
            <em *ganttDragPreview="let preview" class="mine" style="color: red; position: static" [attr.data-state]="preview.preview.mode"></em>
            <svg:path *ganttLinkPreview="let preview" class="mine" style="color: red" [attr.data-state]="preview.preview.fromTaskId" />
            <hr *ganttDropIndicator="let drop" class="mine" style="color: red; position: static" [attr.data-state]="drop.indicator.position" />
        </section>`,
})
class Everything {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly host = host;
}

/** Each part: its element, the state it shows, and the structural key it owns (if any). */
const CASES: {
    part: string;
    tag: string;
    state: string;
    structural?: string;
}[] = [
    { part: "root", tag: "SECTION", state: "false", structural: "position" },
    { part: "scale", tag: "HEADER", state: "2", structural: "position" },
    { part: "scale-row", tag: "OL", state: "month", structural: "position" },
    { part: "scale-cell", tag: "LI", state: "month", structural: "position" },
    { part: "rows", tag: "MAIN", state: "4", structural: "position" },
    { part: "row", tag: "ARTICLE", state: "1", structural: "position" },
    { part: "cell", tag: "P", state: "0", structural: "position" },
    { part: "toggle", tag: "B", state: "true" },
    { part: "timeline-cell", tag: "ASIDE", state: "1", structural: "position" },
    { part: "bar", tag: "FIGURE", state: "160", structural: "position" },
    { part: "progress", tag: "I", state: "0" },
    { part: "resize-handle", tag: "I", state: "end" },
    { part: "progress-handle", tag: "I", state: "none" },
    { part: "link-handle", tag: "I", state: "finish" },
    { part: "links", tag: "svg", state: "1", structural: "position" },
    { part: "link", tag: "path", state: "finish-to-start" },
    { part: "baseline", tag: "SPAN", state: "40", structural: "position" },
];

async function everything() {
    const model = project(FEATURES);
    model.run("task.set-baseline", {
        taskId: "a",
        baseline: { start: "2026-12-01", end: "2026-12-02" },
    });
    const rendered = await render(Everything, { model });
    return { model, root: rendered.root };
}

describe("the primitive contract", () => {
    for (const c of CASES) {
        it(`${c.part}: the app's element, classes and style; its state; its structural style wins`, async () => {
            const { root } = await everything();
            const element = (
                c.part === "root"
                    ? root
                    : root.querySelector(`[data-gantt-part="${c.part}"]`)
            ) as HTMLElement | SVGElement;
            expect(element).not.toBeNull();
            expect(element.tagName).toBe(c.tag);
            expect(element.getAttribute("class")).toBe("mine");
            expect(element.style.color).toBe("red");
            expect(element.getAttribute("data-state")).toBe(c.state);
            if (c.structural) {
                expect(element.style.getPropertyValue(c.structural)).not.toBe(
                    "static",
                );
            }
        });
    }

    it("gives every element a data-gantt-part, and renders no text of its own", async () => {
        const { root } = await everything();
        for (const element of root.querySelectorAll("*")) {
            if (element.tagName === "GANTT-SLOT") continue;
            expect(element.hasAttribute("data-gantt-part")).toBe(true);
        }
        expect(root.textContent?.trim()).toBe("");
    });

    it("renders the previews only while their gesture runs, in their layers, with their state", async () => {
        const { model, root } = await everything();
        const none = () =>
            ["drag-preview", "link-preview", "drop-indicator"].map((name) =>
                root.querySelector(`[data-gantt-part="${name}"]`),
            );
        expect(none()).toEqual([null, null, null]);
        await scroll(root, 1100, 0);
        const axis = model.get("axis");
        const x =
            Math.round(
                (Date.parse("2026-12-01T00:00:00Z") - axis.start) *
                    axis.pxPerMs,
            ) +
            200 -
            1100;
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, 82);
        await pointer("pointermove", root, x + 85, 82);
        const preview = root.querySelector(
            '[data-gantt-part="rows"] > [data-gantt-part="drag-preview"]',
        ) as HTMLElement;
        expect(preview.tagName).toBe("EM");
        expect(preview.getAttribute("data-state")).toBe("move");
        expect(preview.style.position).toBe("absolute");
        await pointer("pointerup", root, x + 85, 82);
        expect(none()).toEqual([null, null, null]);
    });

    it("renders no link element while the link has no path", async () => {
        // the summary collapsed: both ends of l1 are hidden, so it has no path
        const model = project();
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("link-path-by", { linkId: "l1" })).toBeUndefined();
        const { root } = await render(LoneLink, { model });
        expect(root.querySelector('[data-gantt-part="link"]')).toBeNull();
        expect(root.querySelector("path")).toBeNull();
        model.run("task.set-expanded", { taskId: "p", expanded: true });
        await scroll(root, 0, 0);
        expect(
            root.querySelector('[data-gantt-part="link"]')?.getAttribute("d"),
        ).toMatch(/^M/);
    });
});

/** One link, outside the links' collection: rendered only while it has a path. */
@Component({
    imports: [GANTT],
    template: `<div [ganttRoot]="model()" [host]="host"><svg><svg:path *ganttLink="'l1'; let link" [attr.data-type]="link.type" /></svg></div>`,
})
class LoneLink {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly host = host;
}
