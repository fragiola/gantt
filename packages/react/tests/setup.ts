import "./render-counter";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
    cleanup();
});

// jsdom lays nothing out: the chart's parts get the sizes a browser would give the test chart. The
// root is 800 × 400 at (0, 0), its scale header 40 tall, and the list 200 wide (the timeline cells
// start at x 200).
const size = (
    element: Element,
    part: string,
    value: number,
    fallback: number,
) => (element.getAttribute("data-gantt-part") === part ? value : fallback);

Object.defineProperties(HTMLElement.prototype, {
    clientWidth: {
        get(this: HTMLElement) {
            return size(this, "root", 800, 0);
        },
        configurable: true,
    },
    clientHeight: {
        get(this: HTMLElement) {
            return size(this, "root", 400, 0);
        },
        configurable: true,
    },
    offsetHeight: {
        get(this: HTMLElement) {
            return size(this, "scale", 40, 0);
        },
        configurable: true,
    },
});

const rect = (left: number, top: number, width: number, height: number) =>
    ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
        toJSON() {},
    }) as DOMRect;

HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const part = this.getAttribute("data-gantt-part");
    if (part === "root") return rect(0, 0, 800, 400);
    if (part === "timeline-cell") return rect(200, 0, 600, 0);
    return rect(0, 0, 0, 0);
};
