// The render-count and DOM-count budgets (ground rule 2, Issue #7): with stable children functions,
// a drag frame renders only the dragged bar, its links and its ancestors' bars; one `task.update`
// renders only that row; a scroll renders only the rows entering the window; a stable children
// function keeps the rows memoised. The stress chart's DOM stays bounded by the viewport plus the
// overscan, whatever the project's size.
import type { GanttFeatures, GanttModel } from "@fragiola/gantt";
import { act, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Gantt } from "../src";
import { DragPreview, drag } from "../src/drag";
import { Chart, host, large, link, project, row, scaleRow } from "./gantt";
import { part, pointer, scroll, settle } from "./interaction";
import { countRenders } from "./render-counter";

const rootOf = (container: HTMLElement) =>
    container.querySelector('[data-gantt-part="root"]') as HTMLElement;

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
    it("a drag frame renders only the dragged bar, its links and its ancestors' bars", () => {
        const model = project([drag()]);
        const { container } = render(
            <Gantt.Root model={model} host={host}>
                <Gantt.Scale>{scaleRow}</Gantt.Scale>
                <Gantt.Rows>{row}</Gantt.Rows>
                <Gantt.Links>{link}</Gantt.Links>
                <DragPreview />
            </Gantt.Root>,
        );
        settle();
        const root = rootOf(container);
        // 2026-12-01 is 30 days (1200 px) into the range: in view from 1100 px
        scroll(root, 1100, 0);
        const [x, y] = at(model, "2026-12-01", 1);
        pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        // the gesture starts: the dragged bar gets its `data-dragging`
        pointer("pointermove", root, x + 45, y);
        const frames = [];
        for (let i = 2; i <= 6; i++) {
            frames.push(
                countRenders(() =>
                    pointer("pointermove", root, x + 5 + i * 40, y),
                ),
            );
        }
        for (const frame of frames) {
            expect(Object.keys(frame.byName).sort()).toEqual([
                "Bar",
                "DragPreview",
                "Link",
                "Progress",
            ]);
            // the task and its summary
            expect(frame.byName.Bar).toBe(2);
            expect(frame.byName.Link).toBe(1);
        }
        const drop = countRenders(() => pointer("pointerup", root, x + 245, y));
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-07");
        expect(drop.byName.RowSlot ?? 0).toBeLessThanOrEqual(2);
    });

    it("one task.update renders only that row", () => {
        const model = project();
        render(<Chart model={model} />);
        settle();
        const count = countRenders(() =>
            act(() => {
                model.run("task.update", {
                    taskId: "b",
                    fields: { progress: 0.5 },
                });
            }),
        );
        expect(count.byName.RowSlot).toBe(1);
        expect(count.byName.Row).toBe(1);
        expect(count.byName.Rows).toBeUndefined();
        expect(count.byName.Scale).toBeUndefined();
        expect(count.byName.Links).toBeUndefined();
    });

    it("a scroll renders only the rows entering the window", () => {
        const model = large(2000);
        const { container } = render(<Chart model={model} />);
        settle();
        const root = rootOf(container);
        const before = new Set(
            [...root.querySelectorAll('[data-gantt-part="row"]')].map((el) =>
                el.getAttribute("data-task-id"),
            ),
        );
        // ten rows down
        const count = countRenders(() => scroll(root, 0, 320));
        const after = [...root.querySelectorAll('[data-gantt-part="row"]')].map(
            (el) => el.getAttribute("data-task-id"),
        );
        const entering = after.filter((id) => !before.has(id)).length;
        expect(entering).toBe(10);
        expect(count.byName.RowSlot).toBe(entering);
        expect(count.byName.Row).toBe(entering);
        expect(count.byName.Rows).toBe(1);
    });

    it("a stable children function keeps the rows memoised; an inline one re-renders them", () => {
        const model = project();
        // biome-ignore lint/correctness/noComponentHookFactories: the test's own app
        function App(props: { tick: number; inline: boolean }) {
            return (
                <Gantt.Root model={model} host={host} data-tick={props.tick}>
                    <Gantt.Rows>
                        {props.inline ? (task, r) => row(task, r) : row}
                    </Gantt.Rows>
                </Gantt.Root>
            );
        }
        const view = render(<App tick={0} inline={false} />);
        settle();
        const stable = countRenders(() =>
            view.rerender(<App tick={1} inline={false} />),
        );
        settle();
        expect(stable.byName.RowSlot).toBeUndefined();
        expect(stable.byName.Row).toBeUndefined();
        const inline = countRenders(() =>
            view.rerender(<App tick={2} inline={true} />),
        );
        settle();
        expect(inline.byName.RowSlot).toBe(4);
    });
});

describe("DOM count", () => {
    it("the stress chart's DOM stays bounded by the viewport plus the overscan", () => {
        const model = large(10_000);
        const { container } = render(<Chart model={model} />);
        settle();
        const root = rootOf(container);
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
            scroll(root, inline, block);
            const c = counts();
            expect(c.rows).toBeLessThanOrEqual(bound);
            expect(c.links).toBeLessThanOrEqual(bound + 1);
            // 800 px of axis and 200 of overscan each side, 30 px a day, plus the upper rows'
            expect(c.cells).toBeLessThanOrEqual(Math.ceil(1200 / 30) + 4);
            expect(c.elements).toBeLessThan(400);
        }
    });
});
