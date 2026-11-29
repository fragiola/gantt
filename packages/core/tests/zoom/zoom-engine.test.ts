// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { tOf } from "../../src/scale/axis";
import { zoom } from "../../src/zoom/index";
import { mount, unmountAll } from "../engine/harness";
import { doc, task } from "../fixture";

afterEach(unmountAll);

const levels = [
    {
        scales: [
            { unit: "month", step: 1 },
            { unit: "week", step: 1 },
        ],
        cellWidth: 60,
        minCellWidth: 30,
        maxCellWidth: 120,
    },
    {
        scales: [
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ],
        cellWidth: 30,
        minCellWidth: 16,
        maxCellWidth: 120,
    },
] as const;

const chart = () => {
    const m = mount(doc([task("a", "2026-06-01", "2026-12-03")]), {
        features: [zoom({ levels, level: 1 })],
    });
    m.scroll(3000);
    return m;
};

/** The time under client x. */
const timeAt = (m: ReturnType<typeof chart>, x: number) =>
    tOf(m.model.get("axis"), x - 200 + m.engine.get("viewport").scrollInline);

const wheel = (
    m: ReturnType<typeof chart>,
    x: number,
    deltaY: number,
    init: WheelEventInit = {},
) =>
    m.root.dispatchEvent(
        new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: 100,
            deltaY,
            ctrlKey: true,
            ...init,
        }),
    );

describe("zoom() by wheel and pinch (D17)", () => {
    it("keeps the date under the pointer in place (E21)", () => {
        const m = chart();
        const before = timeAt(m, 500);
        wheel(m, 500, -100);
        m.flush();
        expect(m.model.get("zoom-level")).toEqual({ level: 1, cellWidth: 37 });
        expect(Math.abs(timeAt(m, 500) - before)).toBeLessThan(864e5 / 37);
        wheel(m, 300, 400);
        m.flush();
        expect(m.model.get("zoom-level")?.cellWidth).toBeLessThan(37);
    });

    it("coalesces a trackpad's burst of small deltas into one capped step per frame (E22)", () => {
        const m = chart();
        for (let i = 0; i < 50; i++) wheel(m, 500, -10);
        m.flush();
        expect(m.model.get("zoom-level")).toEqual({ level: 1, cellWidth: 38 });
        // lines and pages count as pixels
        wheel(m, 500, -3, { deltaMode: 1 });
        m.flush();
        expect(m.model.get("zoom-level")?.cellWidth).toBe(42);
    });

    it("leaves a wheel without Ctrl or Cmd to the scroller", () => {
        const m = chart();
        const event = new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            deltaY: -100,
        });
        m.root.dispatchEvent(event);
        m.flush();
        expect(event.defaultPrevented).toBe(false);
        expect(m.model.get("zoom-level")?.cellWidth).toBe(30);
    });

    it("keeps an anchor date of zoom.in in place", () => {
        const m = chart();
        const x = 400;
        const anchor = timeAt(m, x);
        m.model.run("zoom.in", {
            anchor: `${new Date(anchor).toISOString().slice(0, 19)}Z`,
        });
        m.flush();
        expect(Math.abs(timeAt(m, x) - anchor)).toBeLessThan(864e5 / 30);
    });
});
