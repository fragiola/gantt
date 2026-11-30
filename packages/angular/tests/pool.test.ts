// The root views a collection pools (Issue #30): an entity leaving the window gives its root view
// (and its view's injector) to one entering, so a scroll creates no root view once the pool is
// warm; the pool is bounded; each entity's view is made anew from the template, so nothing of the
// entity before reaches it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chart, large } from "./gantt";
import { render, scroll } from "./interaction";

/** The hosts of the root views made while it runs (`gantt-slot` elements). */
function slots() {
    const made: Element[] = [];
    const create = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(
        (tag: string, options?: ElementCreationOptions) => {
            const element = create(tag, options);
            if (tag === "gantt-slot") made.push(element);
            return element;
        },
    );
    return {
        made,
        /** the root views alive: a destroyed one's host leaves its box */
        alive: () => made.filter((host) => host.parentNode !== null).length,
    };
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("pooled root views", () => {
    it("a scroll back and forth creates no root view once the pool is warm", async () => {
        const { root } = await render(Chart, { model: large(2000) });
        const roots = slots();
        // ten rows down and back: the rows leaving fill the pool
        await scroll(root, 0, 320);
        await scroll(root, 0, 0);
        const warm = roots.made.length;
        for (let i = 0; i < 5; i++) {
            await scroll(root, 0, 320);
            await scroll(root, 0, 0);
        }
        expect(roots.made.length).toBe(warm);
        // a jump far down replaces every row and link: from the pool too
        await scroll(root, 0, 32 * 1000);
        expect(roots.made.length).toBe(warm);
    });

    it("the pool is bounded, and a reused root view shows its new entity only", async () => {
        const { root } = await render(Chart, { model: large(2000) });
        const roots = slots();
        for (let i = 1; i <= 20; i++) {
            await scroll(root, (i % 4) * 900, 32 * 97 * i);
            // every row is its task's: its bar and its cells carry its id
            for (const row of root.querySelectorAll(
                '[data-gantt-part="row"]',
            )) {
                const id = row.getAttribute("data-task-id");
                expect(
                    row
                        .querySelector('[data-gantt-part="bar"]')
                        ?.getAttribute("data-task-id"),
                ).toBe(id);
                // its place: the flat list's task `tN` is at path `/N`
                expect(row.getAttribute("data-gantt-path")).toBe(
                    `/${id?.slice(1)}`,
                );
            }
        }
        const shown = root.querySelectorAll(
            '[data-gantt-part="row"], [data-gantt-part="bar"], [data-gantt-part="link"], [data-gantt-part="scale-cell"]',
        ).length;
        // what is shown, at most 64 kept by each of the 4 collections (rows, links, 2 scale rows)
        // and at most 256 free ones (the parts')
        expect(roots.alive()).toBeLessThanOrEqual(shown + 4 * 64 + 256);
    });
});
