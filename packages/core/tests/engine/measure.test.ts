// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../../src/drag/index";
import type { ResizeObserverConstructor } from "../../src/engine/host";
import { doc, link, task } from "../fixture";
import { type Mounted, mount, unmountAll } from "./harness";

afterEach(unmountAll);

/** A `ResizeObserver` whose notifications a test sends (jsdom has none). */
const observers = () => {
    const made: { notify(): void; observed: Set<Element> }[] = [];
    const ResizeObserver = class {
        observed = new Set<Element>();
        constructor(readonly notify: () => void) {
            made.push(this);
        }
        observe(el: Element) {
            this.observed.add(el);
        }
        unobserve(el: Element) {
            this.observed.delete(el);
        }
        disconnect() {
            this.observed.clear();
        }
    } as unknown as ResizeObserverConstructor;
    return { made, ResizeObserver };
};

/** Counts the layout reads of the scroller and its cells (the measure's reads). */
const reads = (m: Mounted) => {
    const count = { n: 0 };
    const rect = m.root.getBoundingClientRect.bind(m.root);
    m.root.getBoundingClientRect = () => {
        count.n++;
        return rect();
    };
    return count;
};

const chart = () => {
    const ro = observers();
    const m = mount(
        doc(
            [
                task("a", "2026-12-01", "2026-12-03"),
                task("b", "2026-12-03", "2026-12-05"),
            ],
            [link("ab", "a", "b")],
        ),
        {
            features: [drag()],
            engine: { host: { ResizeObserver: ro.ResizeObserver } },
        },
    );
    const observer = ro.made[0];
    if (!observer) throw new Error("no observer");
    return { m, observer };
};

describe("the list's width (the engine measures it on its own)", () => {
    it("watches the list cells and the timeline cell of one rendered row, besides the root", () => {
        const { m, observer } = chart();
        const row = m.root.querySelector('[data-gantt-part="row"]');
        expect([...observer.observed]).toEqual([
            m.root,
            ...(row?.querySelectorAll(
                '[data-gantt-part="cell"],[data-gantt-part="timeline-cell"]',
            ) ?? []),
        ]);
    });

    it("re-measures when only the list's width changes: the window and the offsets follow, no commit", () => {
        const { m, observer } = chart();
        const commits: string[] = [];
        m.model.subscribe((event) => commits.push(event.command));
        const changes: string[] = [];
        m.engine.subscribe((event) => changes.push(event.type));
        const before = m.engine.get("window");
        expect(m.engine.get("viewport").list).toBe(200);
        m.setList(320);
        observer.notify();
        expect(m.engine.get("viewport").list).toBe(320);
        expect(changes).toEqual(["change"]);
        expect(commits).toEqual([]);
        // the timeline is 120 px narrower: the scale cells' window ends earlier
        expect(m.engine.get("window").timeEnd).toBeLessThan(before.timeEnd);
    });

    it("picks another row once the watched one has left the DOM", () => {
        const { m, observer } = chart();
        // the harness renders every row anew on a change: the watched cells are gone
        m.engine.run("focus-task", { taskId: "b" });
        m.flush();
        observer.notify();
        const watched = [...observer.observed].filter((el) => el !== m.root);
        expect(watched).toHaveLength(2);
        for (const el of watched) expect(el.isConnected).toBe(true);
    });

    it("watches a cell added to the watched row, and measures after a change of columns", () => {
        const { m, observer } = chart();
        const row = m.root.querySelector('[data-gantt-part="row"]') as Element;
        const cell = document.createElement("div");
        cell.setAttribute("data-gantt-part", "cell");
        row.prepend(cell);
        observer.notify();
        expect(observer.observed.has(cell)).toBe(true);
        // two list columns: the harness renders them, the engine measures in its next frame
        m.engine.adapter.configure({ columns: 2 });
        m.setList(280);
        m.flush();
        expect(m.engine.get("viewport").list).toBe(280);
        expect(
            [...observer.observed].filter((el) => el !== m.root),
        ).toHaveLength(3);
    });

    it("measures once per frame, however many notifications the frame has (a work count)", () => {
        const { m, observer } = chart();
        m.flush();
        const count = reads(m);
        observer.notify();
        observer.notify();
        observer.notify();
        expect(count.n).toBe(1);
        // the later ones of the frame: one measure in the next frame
        m.flush();
        expect(count.n).toBe(2);
        m.flush();
        observer.notify();
        expect(count.n).toBe(3);
    });

    it("reads no layout in a drag frame", () => {
        const { m } = chart();
        m.scroll(1100);
        const bar = m.part("a", "bar");
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer("pointerdown", bar, x + 5, y);
        const count = reads(m);
        for (let i = 1; i <= 10; i++) {
            m.pointer("pointermove", m.root, x + 5 + i * 20, y);
            m.flush();
        }
        expect(m.engine.get("drag-preview" as "viewport")).toBeTruthy();
        expect(count.n).toBe(0);
        m.pointer("pointerup", m.root, x + 205, y);
    });
});
