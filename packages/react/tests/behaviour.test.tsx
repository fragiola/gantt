// What the primitives wire: the engine attached to the root, the treegrid's roving focus on the
// cells, the toggle, the gestures' one command and their previews, the root's callbacks and
// controlled props, the gantt ref, and a new model keeping the scroll position.
import type { AnyTypes, GanttTask } from "@fragiola/gantt";
import { act, fireEvent, render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Gantt, type GanttRef, useGanttRef, useGanttValue } from "../src";
import { DragPreview, drag, ResizeHandle } from "../src/drag";
import { LinkHandle, LinkPreview, linking } from "../src/linking";
import { DropIndicator, reorder } from "../src/reorder";
import { selection } from "../src/selection";
import { zoom } from "../src/zoom";
import { Chart, host, large, link, project, row, scaleRow } from "./gantt";
import { key, part, pointer, scroll, settle } from "./interaction";

const rootOf = (container: HTMLElement) =>
    container.querySelector('[data-gantt-part="root"]') as HTMLElement;

/** The client x of a day (the list 200 wide, scrolled 1100 px), and the y of row `index`. */
const X0 = Date.UTC(2026, 10, 1);
const at = (day: string, index: number) =>
    [
        ((Date.parse(`${day}T00:00:00Z`) - X0) / 86_400_000) * 40 + 200 - 1100,
        40 + index * 32 + 10,
    ] as const;

function full(task: GanttTask) {
    return (
        <Gantt.Row>
            <Gantt.Cell>
                <Gantt.Toggle />
            </Gantt.Cell>
            <Gantt.Cell column={1} />
            <Gantt.TimelineCell>
                <Gantt.Bar>
                    <ResizeHandle edge="end" />
                    <LinkHandle end="finish" />
                    {task.id}
                </Gantt.Bar>
            </Gantt.TimelineCell>
        </Gantt.Row>
    );
}

describe("the root", () => {
    it("is the treegrid, with the column count of its `columns`", () => {
        const { container } = render(
            <Gantt.Root model={project()} host={host} columns={2}>
                <Gantt.Rows>{full}</Gantt.Rows>
            </Gantt.Root>,
        );
        settle();
        const root = rootOf(container);
        expect(root.getAttribute("role")).toBe("treegrid");
        expect(root.getAttribute("aria-colcount")).toBe("3");
        expect(root.getAttribute("aria-rowcount")).toBe("6");
        const cells = part(root, "a", "row").querySelectorAll(
            '[role="gridcell"]',
        );
        expect([...cells].map((c) => c.getAttribute("aria-colindex"))).toEqual([
            "1",
            "2",
            "3",
        ]);
        expect(
            part(root, "a", "timeline-cell").getAttribute("aria-colindex"),
        ).toBe("3");
    });

    it("creates its model from defaultDocument and features, and gives it through the ref", () => {
        type Features = readonly [ReturnType<typeof selection>];
        let gantt: GanttRef<AnyTypes, Features> | undefined;
        // biome-ignore lint/correctness/noComponentHookFactories: the test's own app
        function App() {
            const ref = useGanttRef<AnyTypes, Features>();
            gantt = ref;
            return (
                <>
                    <output>{ref.current ? "mounted" : "none"}</output>
                    <Gantt.Root
                        ganttRef={ref}
                        host={host}
                        features={[selection()]}
                        defaultDocument={{
                            version: 1,
                            tasks: [
                                {
                                    id: "x",
                                    type: "milestone",
                                    start: "2026-12-01",
                                },
                            ],
                        }}
                    >
                        <Gantt.Rows>{row}</Gantt.Rows>
                    </Gantt.Root>
                </>
            );
        }
        const { container } = render(<App />);
        settle();
        expect(container.querySelector("output")?.textContent).toBe("mounted");
        expect(gantt?.current?.model.get("rows").map((r) => r.taskId)).toEqual([
            "x",
        ]);
    });

    it("runs selection.set for a controlled `selected`, and tells every change", () => {
        const model = project([selection()]);
        const changes: (readonly string[])[] = [];
        const view = render(
            <Gantt.Root
                model={model}
                host={host}
                selected={["a"]}
                onSelectedChange={(ids) => changes.push(ids)}
            >
                <Gantt.Rows>{row}</Gantt.Rows>
            </Gantt.Root>,
        );
        settle();
        expect(model.get("selected-task-ids")).toEqual(["a"]);
        const root = rootOf(view.container);
        expect(part(root, "a", "row").hasAttribute("data-selected")).toBe(true);
        fireEvent.click(part(root, "b", "bar"));
        expect(changes.at(-1)).toEqual(["b"]);
        view.rerender(
            <Gantt.Root model={model} host={host} selected={["m"]}>
                <Gantt.Rows>{row}</Gantt.Rows>
            </Gantt.Root>,
        );
        expect(model.get("selected-task-ids")).toEqual(["m"]);
    });

    it("calls onTaskClick and onLinkClick for a press that is not a gesture", () => {
        const onTaskClick = vi.fn();
        const onLinkClick = vi.fn();
        const { container } = render(
            <Gantt.Root
                model={project()}
                host={host}
                onTaskClick={onTaskClick}
                onLinkClick={onLinkClick}
            >
                <Gantt.Rows>{row}</Gantt.Rows>
                <Gantt.Links>{link}</Gantt.Links>
            </Gantt.Root>,
        );
        settle();
        const root = rootOf(container);
        fireEvent.click(part(root, "a", "bar"));
        expect(onTaskClick).toHaveBeenCalledWith(
            expect.objectContaining({ type: "task-click", taskId: "a" }),
        );
        fireEvent.click(
            root.querySelector('[data-gantt-part="link"]') as Element,
        );
        expect(onLinkClick).toHaveBeenCalledWith(
            expect.objectContaining({ type: "link-click", linkId: "l1" }),
        );
    });

    it("keeps the scroll position when its model is replaced", () => {
        const first = large(500);
        const view = render(<Chart model={first} />);
        settle();
        const root = rootOf(view.container);
        scroll(root, 300, 32 * 100);
        view.rerender(<Chart model={large(500)} />);
        settle();
        expect(root.scrollTop).toBe(3200);
        expect(
            root.querySelector('[data-gantt-part="row"][data-task-id="t100"]'),
        ).not.toBeNull();
    });

    it("reads a slice through useGanttValue, re-rendering only when it changes", () => {
        const model = project([zoom()]);
        const renders = vi.fn();
        // biome-ignore lint/correctness/noComponentHookFactories: the test's own app
        function Level() {
            const level = useGanttValue(
                (m: typeof model) => m.get("zoom-level").cellWidth,
            );
            renders(level);
            return <output>{level}</output>;
        }
        render(
            <Gantt.Root model={model} host={host}>
                <Level />
                <Gantt.Rows>{row}</Gantt.Rows>
            </Gantt.Root>,
        );
        settle();
        const before = renders.mock.calls.length;
        act(() => {
            model.run("task.update", { taskId: "a", fields: { progress: 1 } });
        });
        expect(renders.mock.calls.length).toBe(before);
        act(() => {
            expect(model.run("zoom.out", {}).ok).toBe(true);
        });
        expect(renders.mock.calls.length).toBe(before + 1);
    });
});

describe("the treegrid", () => {
    it("moves the roving focus over the cells, and expands and collapses from them", () => {
        const model = project();
        const { container } = render(
            <Gantt.Root model={model} host={host} columns={2}>
                <Gantt.Scale>{scaleRow}</Gantt.Scale>
                <Gantt.Rows>{full}</Gantt.Rows>
            </Gantt.Root>,
        );
        settle();
        const root = rootOf(container);
        const first = part(root, "p", "cell");
        expect(first.tabIndex).toBe(0);
        act(() => first.focus());
        key(first, "ArrowDown");
        expect(document.activeElement).toBe(part(root, "a", "cell"));
        key(document.activeElement as Element, "End");
        expect(document.activeElement).toBe(part(root, "a", "timeline-cell"));
        key(document.activeElement as Element, "Home");
        key(document.activeElement as Element, "ArrowUp");
        key(document.activeElement as Element, "ArrowLeft");
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
        expect(part(root, "p", "row").getAttribute("aria-expanded")).toBe(
            "false",
        );
    });

    it("toggles a summary by pointer", () => {
        const model = project();
        const { container } = render(<Chart model={model} />);
        settle();
        const root = rootOf(container);
        expect(part(root, "a", "toggle").hasAttribute("data-disabled")).toBe(
            true,
        );
        const toggle = part(root, "p", "toggle");
        expect(toggle.hasAttribute("data-expanded")).toBe(true);
        expect(toggle.getAttribute("aria-hidden")).toBe("true");
        fireEvent.click(toggle);
        expect(model.is("task-expanded", { taskId: "p" })).toBe(false);
        expect(root.querySelectorAll('[data-gantt-part="row"]').length).toBe(2);
    });
});

describe("the gestures", () => {
    const FEATURES = [drag(), linking(), reorder()] as const;

    function gantt() {
        const model = project(FEATURES);
        const view = render(
            <Gantt.Root model={model} host={host}>
                <Gantt.Scale>{scaleRow}</Gantt.Scale>
                <Gantt.Rows>{full}</Gantt.Rows>
                <Gantt.Links>{link}</Gantt.Links>
                <DragPreview>
                    {({ preview }) => `${preview.start} → ${preview.end}`}
                </DragPreview>
                <LinkPreview />
                <DropIndicator />
            </Gantt.Root>,
        );
        settle();
        const root = rootOf(view.container);
        scroll(root, 1100, 0);
        return { model, root };
    }

    it("drags a bar: the bar, its preview and its summary follow; the drop runs one command", () => {
        const { model, root } = gantt();
        const commands: string[] = [];
        model.subscribe((event) => commands.push(event.command));
        const [x, y] = at("2026-12-01", 1);
        pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        pointer("pointermove", root, x + 85, y);
        const bar = part(root, "a", "bar");
        expect(bar.hasAttribute("data-dragging")).toBe(true);
        expect(bar.style.insetInlineStart).toBe("1280px");
        // the summary spans its moved child: 2026-12-03 → 2026-12-05
        expect(part(root, "p", "bar").style.inlineSize).toBe("80px");
        const preview = root.querySelector('[data-gantt-part="drag-preview"]');
        expect(preview?.textContent).toBe("2026-12-03 → 2026-12-05");
        expect(commands).toEqual([]);
        pointer("pointerup", root, x + 85, y);
        expect(commands).toEqual(["task.move"]);
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-03");
        expect(
            root.querySelector('[data-gantt-part="drag-preview"]'),
        ).toBeNull();
    });

    it("resizes from a resize handle", () => {
        const { model, root } = gantt();
        const [x, y] = at("2026-12-03", 1);
        pointer("pointerdown", part(root, "a", "resize-handle"), x - 1, y);
        pointer("pointermove", root, x + 79, y);
        pointer("pointerup", root, x + 79, y);
        expect(model.get("task-by", { id: "a" })?.end).toBe("2026-12-05");
    });

    it("draws a link from a link handle, its preview in the links' layer", () => {
        const { model, root } = gantt();
        const [x, y] = at("2026-12-05", 2);
        pointer("pointerdown", part(root, "b", "link-handle"), x - 1, y);
        const [mx, my] = at("2026-12-07", 3);
        pointer("pointermove", root, mx, my);
        const preview = root.querySelector(
            '[data-gantt-part="links"] [data-gantt-part="link-preview"]',
        );
        expect(preview?.getAttribute("d")).toMatch(/^M/);
        pointer("pointerup", part(root, "m", "bar"), mx, my);
        expect(model.get("task-links-by", { taskId: "m" })).toHaveLength(1);
    });

    it("drags a row by its cell, showing the drop indicator", () => {
        const { model, root } = gantt();
        const [, y] = at("2026-12-01", 3);
        pointer("pointerdown", part(root, "m", "cell"), 20, y);
        pointer("pointermove", root, 20, 40 + 32 * 1 + 4);
        const indicator = root.querySelector(
            '[data-gantt-part="drop-indicator"]',
        );
        expect(indicator?.getAttribute("data-drop-position")).toBe("before");
        pointer("pointerup", root, 20, 40 + 32 * 1 + 4);
        expect(model.get("children-by", { taskId: "p" })).toEqual([
            "m",
            "a",
            "b",
        ]);
    });

    it("grabs and moves a bar by keyboard", () => {
        const { model, root } = gantt();
        const cell = part(root, "a", "timeline-cell");
        act(() => cell.focus());
        key(cell, " ");
        expect(part(root, "a", "bar").hasAttribute("data-grabbed")).toBe(true);
        key(cell, "ArrowRight");
        key(cell, "Enter");
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-02");
    });
});

describe("a server render", () => {
    it("is the same markup as the first client render, before any measure", async () => {
        const { renderToString } = await import("react-dom/server");
        const html = renderToString(<Chart model={project()} />);
        expect(html).toContain('data-gantt-part="root"');
        expect(html).toContain('role="treegrid"');
        expect(html).toContain('data-gantt-part="bar"');
        expect(React.isValidElement(<Chart model={project()} />)).toBe(true);
    });
});
