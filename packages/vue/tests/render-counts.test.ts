// The render-count and DOM-count tests (ground rule 2), the same as packages/react's: with a
// template's (stable) slots, a drag frame renders only the dragged bar, its links and its
// ancestors' bars; one `task.update` renders only that row; a scroll renders only the rows entering
// the window (Vue's counts are React's or fewer); a stable slot keeps the rows memoised, a render function's new slot does not. The
// stress chart's DOM stays bounded by the viewport plus the overscan, whatever the project's size.
// A component counts once per mount and once per update (Vue's `beforeMount`, `beforeUpdate`).
import type { GanttFeatures, GanttModel } from "@fragiola/gantt";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { type ComponentOptions, h, nextTick } from "vue";
import { Gantt } from "../src";
import { drag } from "../src/drag";
import { Chart, host, large, PARTS, project, view } from "./gantt";
import { part, pointer, rootOf, scroll, settle } from "./interaction";

/** What a counting window saw: the components mounted or updated, by name. */
interface RenderCount {
    renders: number;
    byName: Record<string, number>;
}

let counting: RenderCount | null = null;

function counted(this: { $options: { name?: string } }) {
    if (!counting) return;
    counting.renders++;
    const name = (this.$options.name ?? "anonymous").replace(/^Gantt/, "");
    counting.byName[name] = (counting.byName[name] ?? 0) + 1;
}

/** Every component's mount and update (a render each). */
const COUNTER: ComponentOptions = {
    beforeMount: counted,
    beforeUpdate: counted,
};

/** Counts the components Vue renders for `run`, its flushes included. */
async function countRenders(run: () => Promise<void>): Promise<RenderCount> {
    const count: RenderCount = { renders: 0, byName: {} };
    counting = count;
    try {
        await run();
    } finally {
        counting = null;
    }
    return count;
}

async function mounted(component: ReturnType<typeof view>, props: object) {
    const wrapper = mount(component, {
        props,
        attachTo: document.body,
        global: { mixins: [COUNTER] },
    });
    await settle();
    return { wrapper, root: rootOf(wrapper.element.parentElement as Element) };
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
    it("a drag frame renders only the dragged bar, its links and its ancestors' bars", async () => {
        const model = project([drag()]);
        const { root } = await mounted(
            view(
                `<Gantt.Root :model="model" :host="host">${PARTS}<DragPreview /></Gantt.Root>`,
                ["model", "host"],
            ),
            { model, host },
        );
        await scroll(root, 1100, 0);
        const [x, y] = at(model, "2026-12-01", 1);
        await pointer("pointerdown", part(root, "a", "bar"), x + 5, y);
        // the gesture starts: the dragged bar gets its `data-dragging`
        await pointer("pointermove", root, x + 45, y);
        const frames: RenderCount[] = [];
        for (let i = 2; i <= 6; i++) {
            frames.push(
                await countRenders(() =>
                    pointer("pointermove", root, x + 5 + i * 40, y),
                ),
            );
        }
        for (const frame of frames) {
            // React's, less the bar's `Progress`: its progress did not change, and Vue re-renders
            // a child only when what it reads did (React re-renders a child with its parent)
            expect(Object.keys(frame.byName).sort()).toEqual([
                "Bar",
                "DragPreview",
                "Link",
            ]);
            // the task and its summary
            expect(frame.byName.Bar).toBe(2);
            expect(frame.byName.Link).toBe(1);
        }
        const drop = await countRenders(() =>
            pointer("pointerup", root, x + 245, y),
        );
        expect(model.get("task-by", { id: "a" })?.start).toBe("2026-12-07");
        expect(drop.byName.RowSlot ?? 0).toBeLessThanOrEqual(2);
    });

    it("one task.update renders only that row", async () => {
        const model = project();
        await mounted(Chart, { model, host });
        const count = await countRenders(async () => {
            model.run("task.update", {
                taskId: "b",
                fields: { progress: 0.5 },
            });
            await nextTick();
        });
        expect(count.byName.RowSlot).toBe(1);
        expect(count.byName.Row ?? 0).toBeLessThanOrEqual(1);
        expect(count.byName.Rows).toBeUndefined();
        expect(count.byName.Scale).toBeUndefined();
        expect(count.byName.Links).toBeUndefined();
    });

    it("a scroll renders only the rows entering the window", async () => {
        const model = large(2000);
        const { root } = await mounted(Chart, { model, host });
        const before = new Set(
            [...root.querySelectorAll('[data-gantt-part="row"]')].map((el) =>
                el.getAttribute("data-task-id"),
            ),
        );
        // ten rows down
        const count = await countRenders(() => scroll(root, 0, 320));
        const after = [...root.querySelectorAll('[data-gantt-part="row"]')].map(
            (el) => el.getAttribute("data-task-id"),
        );
        const entering = after.filter((id) => !before.has(id)).length;
        expect(entering).toBe(10);
        expect(count.byName.RowSlot).toBe(entering);
        expect(count.byName.Row).toBe(entering);
        expect(count.byName.Rows).toBe(1);
    });

    it("a stable slot keeps the rows memoised; a render function's new slot re-renders them", async () => {
        const model = project();
        const Stable = view(
            `<Gantt.Root :model="model" :host="host" :data-tick="tick">
                <Gantt.Rows v-slot="{ task }"><Gantt.Row /></Gantt.Rows>
            </Gantt.Root>`,
            ["model", "host", "tick"],
        );
        const stable = await mounted(Stable, { model, host, tick: 0 });
        const kept = await countRenders(async () => {
            await stable.wrapper.setProps({ tick: 1 });
            await settle();
        });
        expect(kept.byName.RowSlot).toBeUndefined();
        expect(kept.byName.Row).toBeUndefined();
        stable.wrapper.unmount();
        // a render function's slots are new functions on every render (no `$stable` hint)
        const inline = await mounted(
            {
                props: ["tick"],
                render(this: { tick: number }) {
                    return h(
                        Gantt.Root,
                        { model: model as never, host, "data-tick": this.tick },
                        () =>
                            h(Gantt.Rows, null, {
                                default: () => h(Gantt.Row),
                            }),
                    );
                },
            } as ReturnType<typeof view>,
            { tick: 0 },
        );
        const again = await countRenders(async () => {
            await inline.wrapper.setProps({ tick: 1 });
            await settle();
        });
        expect(again.byName.RowSlot).toBe(4);
    });
});

describe("DOM count", () => {
    it("the stress chart's DOM stays bounded by the viewport plus the overscan", async () => {
        const model = large(10_000);
        const { root } = await mounted(Chart, { model, host });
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
