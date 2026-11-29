// What the directives wire, as packages/react's and packages/vue's tests: the engine attached to
// the root, the treegrid's roving focus on the cells, the toggle, the gestures' one command and
// their previews (moved into their layers), the root's outputs and `[(selected)]`, the gantt ref,
// a new model keeping the scroll position, and a change on screen before the next task (the
// zoneless render).
import { Component, input, signal } from "@angular/core";
import type { GanttFeatures, GanttModel } from "@fragiola/gantt";
import { describe, expect, it, vi } from "vitest";
import {
    drag,
    GanttDragPreviewDirective,
    GanttResizeHandleDirective,
} from "../drag/public-api";
import {
    GanttLinkHandleDirective,
    GanttLinkPreviewDirective,
    linking,
} from "../linking/public-api";
import { GanttDropIndicatorDirective, reorder } from "../reorder/public-api";
import {
    GanttSelectionRootDirective,
    selection,
} from "../selection/public-api";
import {
    createGanttRef,
    GANTT,
    type GanttRef,
    injectGanttValue,
} from "../src/public-api";
import { zoom } from "../zoom/public-api";
import { Chart, host, large, PARTS, project } from "./gantt";
import { key, part, pointer, render, scroll, settle } from "./interaction";

/** The client x of a day (the list 200 wide, scrolled 1100 px), and the y of row `index`. */
const X0 = Date.UTC(2026, 10, 1);
const at = (day: string, index: number) =>
    [
        ((Date.parse(`${day}T00:00:00Z`) - X0) / 86_400_000) * 40 + 200 - 1100,
        40 + index * 32 + 10,
    ] as const;

/** A row with two list cells, a toggle, the handles and the task's id. */
const FULL = `
    <div ganttRows>
        <ng-template ganttRowsItem let-task>
            <div ganttRow>
                <div ganttCell><span ganttToggle></span></div>
                <div [ganttCell]="1"></div>
                <div ganttTimelineCell>
                    <div *ganttBar>
                        <div [ganttResizeHandle]="'end'"></div>
                        <div [ganttLinkHandle]="'finish'"></div>
                        {{ task.id }}
                    </div>
                </div>
            </div>
        </ng-template>
    </div>`;

@Component({
    imports: [GANTT, GanttResizeHandleDirective, GanttLinkHandleDirective],
    template: `<div [ganttRoot]="model()" [host]="host" columns="2">${FULL}</div>`,
})
class Grid {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly host = host;
}

describe("the root", () => {
    it("is the treegrid, with the column count of its `columns`", async () => {
        const { root } = await render(Grid, { model: project() });
        expect(root.getAttribute("role")).toBe("treegrid");
        expect(root.getAttribute("aria-colcount")).toBe("3");
        expect(root.getAttribute("aria-rowcount")).toBe("6");
        expect(root.style.overflow).toBe("auto");
        expect(part(root, "a", "row").getAttribute("aria-level")).toBe("2");
    });

    it("creates its model from defaultDocument and features, and gives it through the ref", async () => {
        @Component({
            imports: [GANTT],
            template: `
                <p>{{ gantt.current ? "on" : "off" }}</p>
                <div ganttRoot [defaultDocument]="doc" [features]="features" [host]="host" [ganttRef]="gantt">${PARTS}</div>`,
        })
        class Own {
            readonly doc = {
                version: 1 as const,
                tasks: [
                    {
                        id: "x",
                        type: "task" as const,
                        start: "2026-12-01",
                        end: "2026-12-02",
                    },
                ],
            };
            readonly features = [zoom()] as const;
            readonly host = host;
            readonly gantt: GanttRef<
                never,
                readonly [ReturnType<typeof zoom>]
            > = createGanttRef();
        }
        const { component, container, root } = await render(Own);
        expect(container.querySelector("p")?.textContent).toBe("on");
        const model = component.gantt.current?.model;
        expect(model?.get("task-by", { id: "x" })?.end).toBe("2026-12-02");
        expect(model?.run("zoom.in", {}).ok).toBe(true);
        expect(root.querySelectorAll('[data-gantt-part="row"]')).toHaveLength(
            1,
        );
    });

    it("runs selection.set for `[(selected)]`, and tells every change", async () => {
        @Component({
            imports: [GANTT, GanttSelectionRootDirective],
            template: `<div [ganttRoot]="model()" [host]="host" [(selected)]="selected">${PARTS}</div>`,
        })
        class Selected {
            readonly model = input.required<GanttModel<never, GanttFeatures>>();
            readonly host = host;
            readonly selected = signal<readonly string[]>(["a"]);
        }
        const model = project([selection()]);
        const { component, root } = await render(Selected, {
            model,
        });
        expect(model.get("selected-task-ids")).toEqual(["a"]);
        expect(part(root, "a", "row").hasAttribute("data-selected")).toBe(true);
        model.run("selection.set", { taskIds: ["b"] });
        await settle();
        expect(component.selected()).toEqual(["b"]);
        component.selected.set(["m"]);
        await settle();
        expect(model.get("selected-task-ids")).toEqual(["m"]);
    });

    it("warns once when `[(selected)]` has no selection feature", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        @Component({
            imports: [GANTT, GanttSelectionRootDirective],
            template: `<div [ganttRoot]="model()" [host]="host" [selected]="['a']"></div>`,
        })
        class Missing {
            readonly model = input.required<GanttModel<never, GanttFeatures>>();
            readonly host = host;
        }
        await render(Missing, { model: project() });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toMatch(/selection feature/);
        warn.mockRestore();
    });

    it("emits taskClick and linkClick for a press that is not a gesture", async () => {
        @Component({
            imports: [GANTT],
            template: `<div [ganttRoot]="model()" [host]="host" (taskClick)="clicked.push($event.taskId)" (linkClick)="links.push($event.linkId)">${PARTS}</div>`,
        })
        class Clicks {
            readonly model = input.required<GanttModel<never, GanttFeatures>>();
            readonly host = host;
            readonly clicked: string[] = [];
            readonly links: string[] = [];
        }
        const { component, root } = await render(Clicks, {
            model: project(),
        });
        await scroll(root, 1100, 0);
        const [x, y] = at("2026-12-01", 1);
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        await pointer("pointerup", part(root, "a", "bar"), x + 5, y);
        part(root, "a", "bar").click();
        await settle();
        expect(component.clicked).toEqual(["a"]);
        const link = root.querySelector('[data-gantt-part="link"]') as Element;
        link.dispatchEvent(
            new PointerEvent("pointerdown", {
                bubbles: true,
                pointerId: 1,
                pointerType: "mouse",
                buttons: 1,
            }),
        );
        link.dispatchEvent(
            new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }),
        );
        link.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        await settle();
        expect(component.links).toEqual(["l1"]);
    });

    it("keeps the scroll position when its model is replaced", async () => {
        const rendered = await render(Chart, { model: large(200) });
        await scroll(rendered.root, 300, 32 * 50);
        await rendered.set({ model: large(300) });
        expect(rendered.root.scrollTop).toBe(32 * 50);
        expect(rendered.root.scrollLeft).toBe(300);
        expect(
            rendered.root.querySelector('[data-gantt-part="row"]'),
        ).not.toBeNull();
    });

    it("reads a value through injectGanttValue, rendering again only when it changes", async () => {
        const reads: number[] = [];
        @Component({
            selector: "test-count",
            template: `{{ probe() }}{{ count() }}`,
        })
        class Count {
            readonly count = injectGanttValue(
                (model) => model.get("rows").length,
            );
            probe(): string {
                reads.push(this.count());
                return "";
            }
        }
        @Component({
            imports: [GANTT, Count],
            template: `<div [ganttRoot]="model()" [host]="host"><test-count /></div>`,
        })
        class Counted {
            readonly model = input.required<GanttModel<never, GanttFeatures>>();
            readonly host = host;
        }
        const model = project();
        const { container } = await render(Counted, { model });
        expect(container.textContent).toBe("4");
        reads.length = 0;
        model.run("task.update", { taskId: "a", fields: { progress: 0.5 } });
        await settle();
        expect(reads).toEqual([]);
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        await settle();
        expect(container.textContent).toBe("2");
        expect(reads).toEqual([2]);
    });

    it("renders a change before the next task (zoneless)", async () => {
        const model = project();
        const { root } = await render(Chart, { model });
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        await Promise.resolve();
        await Promise.resolve();
        expect(root.querySelectorAll('[data-gantt-part="row"]')).toHaveLength(
            2,
        );
    });
});

describe("the treegrid", () => {
    it("moves the roving focus over the cells, and expands and collapses from them", async () => {
        const model = project();
        const { root } = await render(Grid, { model });
        const first = part(root, "p", "cell");
        expect(first.tabIndex).toBe(0);
        first.focus();
        await settle();
        await key(first, "ArrowDown");
        expect(document.activeElement).toBe(part(root, "a", "cell"));
        await key(document.activeElement as Element, "End");
        expect(document.activeElement).toBe(part(root, "a", "timeline-cell"));
        await key(document.activeElement as Element, "Home");
        await key(document.activeElement as Element, "ArrowUp");
        await key(document.activeElement as Element, "ArrowLeft");
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
        expect(part(root, "p", "row").getAttribute("aria-expanded")).toBe(
            "false",
        );
    });

    it("toggles a summary by pointer", async () => {
        const model = project();
        const { root } = await render(Chart, { model });
        expect(part(root, "a", "toggle").hasAttribute("data-disabled")).toBe(
            true,
        );
        const toggle = part(root, "p", "toggle");
        expect(toggle.hasAttribute("data-expanded")).toBe(true);
        expect(toggle.getAttribute("aria-hidden")).toBe("true");
        toggle.click();
        await settle();
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
    });
});

const FEATURES = [drag(), linking(), reorder()] as const;

@Component({
    imports: [
        GANTT,
        GanttResizeHandleDirective,
        GanttLinkHandleDirective,
        GanttDragPreviewDirective,
        GanttLinkPreviewDirective,
        GanttDropIndicatorDirective,
    ],
    template: `
        <div [ganttRoot]="model()" [host]="host" columns="2">
            <div ganttScale>
                <ng-template ganttScaleItem let-index="index">
                    <div [ganttScaleRow]="index">
                        <ng-template ganttScaleRowItem let-cell><div [ganttScaleCell]="cell"></div></ng-template>
                    </div>
                </ng-template>
            </div>
            ${FULL}
            <svg ganttLinks>
                <ng-template ganttLinksItem let-linkId><svg:path [ganttLink]="linkId" /></ng-template>
            </svg>
            <div *ganttDragPreview="let preview">{{ preview.preview.start }} → {{ preview.preview.end }}</div>
            <svg:path *ganttLinkPreview />
            <div *ganttDropIndicator></div>
        </div>`,
})
class Gestures {
    readonly model = input.required<GanttModel<never, GanttFeatures>>();
    readonly host = host;
}

describe("the gestures", () => {
    async function gantt() {
        const model = project(FEATURES);
        const { root } = await render(Gestures, { model });
        await scroll(root, 1100, 0);
        return { model, root };
    }

    it("drags a bar: the bar, its preview and its summary follow; the drop runs one command", async () => {
        const { model, root } = await gantt();
        const commands: string[] = [];
        model.subscribe((event) => commands.push(event.command));
        const [x, y] = at("2026-12-01", 1);
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        await pointer("pointermove", root, x + 85, y);
        const bar = part(root, "a", "bar");
        expect(bar.hasAttribute("data-dragging")).toBe(true);
        expect(bar.style.insetInlineStart).toBe("1280px");
        // the summary spans its moved child: 2026-12-03 → 2026-12-05
        expect(part(root, "p", "bar").style.inlineSize).toBe("80px");
        const preview = root.querySelector(
            '[data-gantt-part="rows"] > [data-gantt-part="drag-preview"]',
        );
        expect(preview?.textContent).toBe("2026-12-03 → 2026-12-05");
        expect(commands).toEqual([]);
        await pointer("pointerup", root, x + 85, y);
        expect(commands).toEqual(["task.move"]);
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-03");
        expect(
            root.querySelector('[data-gantt-part="drag-preview"]'),
        ).toBeNull();
    });

    it("resizes from a resize handle", async () => {
        const { model, root } = await gantt();
        const [x, y] = at("2026-12-03", 1);
        await pointer(
            "pointerdown",
            part(root, "a", "resize-handle"),
            x - 1,
            y,
        );
        await pointer("pointermove", root, x + 79, y);
        await pointer("pointerup", root, x + 79, y);
        expect(model.get("task-by", { id: "a" })?.end).toBe("2026-12-05");
    });

    it("draws a link from a link handle, its preview in the links' layer", async () => {
        const { model, root } = await gantt();
        const [x, y] = at("2026-12-05", 2);
        await pointer("pointerdown", part(root, "b", "link-handle"), x - 1, y);
        const [mx, my] = at("2026-12-07", 3);
        await pointer("pointermove", root, mx, my);
        const preview = root.querySelector(
            '[data-gantt-part="links"] [data-gantt-part="link-preview"]',
        );
        expect(preview?.getAttribute("d")).toMatch(/^M/);
        expect(preview?.namespaceURI).toBe("http://www.w3.org/2000/svg");
        await pointer("pointerup", part(root, "m", "bar"), mx, my);
        expect(model.get("task-links-by", { taskId: "m" })).toHaveLength(1);
    });

    it("drags a row by its cell, showing the drop indicator", async () => {
        const { model, root } = await gantt();
        const [, y] = at("2026-12-01", 3);
        await pointer("pointerdown", part(root, "m", "cell"), 20, y);
        await pointer("pointermove", root, 20, 40 + 32 * 1 + 4);
        const indicator = root.querySelector(
            '[data-gantt-part="rows"] > [data-gantt-part="drop-indicator"]',
        );
        expect(indicator?.getAttribute("data-drop-position")).toBe("before");
        await pointer("pointerup", root, 20, 40 + 32 * 1 + 4);
        expect(model.get("children-by", { taskId: "p" })).toEqual([
            "m",
            "a",
            "b",
        ]);
    });

    it("grabs and moves a bar by keyboard", async () => {
        const { model, root } = await gantt();
        const cell = part(root, "a", "timeline-cell");
        cell.focus();
        await settle();
        await key(cell, " ");
        expect(part(root, "a", "bar").hasAttribute("data-grabbed")).toBe(true);
        await key(cell, "ArrowRight");
        await key(cell, "Enter");
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-02");
    });
});
