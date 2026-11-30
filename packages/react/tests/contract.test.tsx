// The primitive contract (components/primitives.md), part by part: `render` as an element and as
// a function of the props and the state, `ref` a plain prop, `className` and `style` from the
// state, the consumer's props forwarded and its handlers after the primitive's, structural style
// winning over the consumer's, `data-gantt-part` on every element, and no text of its own.
import type { GanttTask, Row, ScaleCell } from "@fragiola/gantt";
import { act, fireEvent, render } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Gantt } from "../src";
import { Baseline, baselines } from "../src/baselines";
import { DragPreview, drag, ProgressHandle, ResizeHandle } from "../src/drag";
import { LinkHandle, LinkPreview, linking } from "../src/linking";
import { DropIndicator, reorder } from "../src/reorder";
import { host, project } from "./gantt";
import { settle } from "./interaction";

type Props = Record<string, unknown>;

/** A part, rendered with `props` in a chart that has the context it needs. */
interface Case {
    part: string;
    /** the structural style key the part sets */
    structural?: string;
    element: (props: Props) => React.ReactElement;
}

const FEATURES = [drag(), linking(), reorder(), baselines()] as const;

function chart(content: {
    root?: Props;
    scale?: (index: number) => React.ReactNode;
    cell?: (cell: ScaleCell) => React.ReactNode;
    row?: (task: GanttTask, row: Row) => React.ReactNode;
    links?: Props;
    link?: Props;
}) {
    const model = project(FEATURES);
    model.run("task.set-baseline", {
        taskId: "a",
        baseline: { start: "2026-12-01", end: "2026-12-02" },
    });
    const scaleCell =
        content.cell ?? ((cell) => <Gantt.ScaleCell cell={cell} />);
    return (
        <Gantt.Root model={model} host={host} {...content.root}>
            <Gantt.Scale>
                {(_unit, index) =>
                    content.scale?.(index) ?? (
                        <Gantt.ScaleRow index={index}>
                            {scaleCell}
                        </Gantt.ScaleRow>
                    )
                }
            </Gantt.Scale>
            <Gantt.Rows>
                {(task, r) =>
                    content.row?.(task, r) ?? (
                        <Gantt.Row>
                            <Gantt.Cell />
                            <Gantt.TimelineCell />
                        </Gantt.Row>
                    )
                }
            </Gantt.Rows>
            <Gantt.Links {...content.links}>
                {(id) => <Gantt.Link linkId={id} {...content.link} />}
            </Gantt.Links>
        </Gantt.Root>
    );
}

/** A part inside the row of task `a`, the others rendering a bare row. */
const inRow =
    (make: (props: Props) => React.ReactNode) =>
    (props: Props): React.ReactElement =>
        chart({
            row: (task) =>
                task.id === "a" ? (
                    <Gantt.Row>
                        <Gantt.Cell />
                        <Gantt.TimelineCell>{make(props)}</Gantt.TimelineCell>
                    </Gantt.Row>
                ) : (
                    <Gantt.Row />
                ),
        });

const inBar = (make: (props: Props) => React.ReactNode) =>
    inRow((props) => <Gantt.Bar>{make(props)}</Gantt.Bar>);

const CASES: Case[] = [
    {
        part: "root",
        structural: "overflow",
        element: (props) => chart({ root: props }),
    },
    {
        part: "scale",
        structural: "position",
        element: (props) => (
            <Gantt.Root model={project()} host={host}>
                <Gantt.Scale {...props}>{() => null}</Gantt.Scale>
            </Gantt.Root>
        ),
    },
    {
        part: "scale-row",
        structural: "position",
        element: (props) =>
            chart({
                scale: (index) =>
                    index === 0 ? (
                        <Gantt.ScaleRow index={0} {...props}>
                            {() => null}
                        </Gantt.ScaleRow>
                    ) : null,
            }),
    },
    {
        part: "scale-cell",
        structural: "position",
        element: (props) =>
            chart({
                scale: (index) =>
                    index === 0 ? (
                        <Gantt.ScaleRow index={0}>
                            {(cell) => (
                                <Gantt.ScaleCell cell={cell} {...props} />
                            )}
                        </Gantt.ScaleRow>
                    ) : null,
            }),
    },
    {
        part: "rows",
        structural: "position",
        element: (props) => (
            <Gantt.Root model={project()} host={host}>
                <Gantt.Rows {...props}>{() => null}</Gantt.Rows>
            </Gantt.Root>
        ),
    },
    {
        part: "row",
        structural: "position",
        element: (props) =>
            chart({
                row: (task) =>
                    task.id === "a" ? <Gantt.Row {...props} /> : <Gantt.Row />,
            }),
    },
    {
        part: "cell",
        structural: "position",
        element: (props) =>
            chart({
                row: (task) => (
                    <Gantt.Row>
                        {task.id === "a" ? <Gantt.Cell {...props} /> : null}
                    </Gantt.Row>
                ),
            }),
    },
    {
        part: "toggle",
        element: (props) =>
            chart({
                row: (task) => (
                    <Gantt.Row>
                        <Gantt.Cell>
                            {task.id === "a" ? (
                                <Gantt.Toggle {...props} />
                            ) : null}
                        </Gantt.Cell>
                    </Gantt.Row>
                ),
            }),
    },
    {
        part: "timeline-cell",
        structural: "position",
        element: (props) =>
            chart({
                row: (task) => (
                    <Gantt.Row>
                        {task.id === "a" ? (
                            <Gantt.TimelineCell {...props} />
                        ) : null}
                    </Gantt.Row>
                ),
            }),
    },
    {
        part: "bar",
        structural: "position",
        element: inRow((p) => <Gantt.Bar {...p} />),
    },
    {
        part: "progress",
        structural: "inlineSize",
        element: inBar((p) => <Gantt.Progress {...p} />),
    },
    {
        part: "baseline",
        structural: "position",
        element: inRow((p) => <Baseline {...p} />),
    },
    {
        part: "resize-handle",
        element: inBar((p) => <ResizeHandle edge="end" {...p} />),
    },
    {
        part: "progress-handle",
        element: inBar((p) => <ProgressHandle {...p} />),
    },
    {
        part: "link-handle",
        element: inBar((p) => <LinkHandle end="finish" {...p} />),
    },
    {
        part: "links",
        structural: "position",
        element: (props) => chart({ links: props }),
    },
    {
        part: "link",
        structural: "pointerEvents",
        element: (props) => chart({ link: props }),
    },
];

const find = (container: HTMLElement, part: string) =>
    container.querySelector(`[data-gantt-part="${part}"][data-probe]`) as
        | HTMLElement
        | SVGElement
        | null;

describe("the primitive contract", () => {
    for (const c of CASES) {
        describe(c.part, () => {
            it("forwards props, applies className and style from its state, and composes handlers", () => {
                const order: string[] = [];
                const ref = React.createRef<Element>();
                const className = vi.fn(() => "from-state");
                const { container } = render(
                    c.element({
                        "data-probe": "",
                        "aria-describedby": "help",
                        className,
                        style: () => ({ color: "red" }),
                        ref,
                        onClick: () => order.push("consumer"),
                    }),
                );
                settle();
                const el = find(container, c.part);
                expect(el).not.toBeNull();
                expect(el?.getAttribute("aria-describedby")).toBe("help");
                expect(el?.getAttribute("class")).toContain("from-state");
                expect(className).toHaveBeenCalledWith(expect.any(Object));
                expect((el as HTMLElement).style.color).toBe("red");
                expect(ref.current).toBe(el);
                fireEvent.click(el as Element);
                expect(order).toEqual(["consumer"]);
            });

            it("renders through `render`, an element or a function of the props and the state", () => {
                const asElement = render(
                    c.element({ "data-probe": "", render: <section /> }),
                );
                settle();
                const el = find(asElement.container, c.part);
                expect(el?.tagName.toLowerCase()).toBe("section");
                asElement.unmount();
                const states: unknown[] = [];
                const asFunction = render(
                    c.element({
                        "data-probe": "",
                        render: (props: Props, state: unknown) => {
                            states.push(state);
                            return <article {...props} />;
                        },
                    }),
                );
                settle();
                expect(
                    find(asFunction.container, c.part)?.tagName.toLowerCase(),
                ).toBe("article");
                expect(states.at(-1)).toEqual(expect.any(Object));
            });

            if (c.structural) {
                it("keeps its structural style over the consumer's", () => {
                    const key = c.structural as string;
                    const { container } = render(
                        c.element({
                            "data-probe": "",
                            style: { [key]: "inherit" },
                        }),
                    );
                    settle();
                    const el = find(container, c.part) as HTMLElement;
                    expect(
                        el.style.getPropertyValue(
                            key.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`),
                        ),
                    ).not.toBe("inherit");
                });
            }
        });
    }

    it("gives every element a data-gantt-part, and renders no text of its own", () => {
        const { container } = render(
            chart({
                row: () => (
                    <Gantt.Row>
                        <Gantt.Cell>
                            <Gantt.Toggle />
                        </Gantt.Cell>
                        <Gantt.TimelineCell>
                            <Baseline />
                            <Gantt.Bar>
                                <Gantt.Progress />
                                <ResizeHandle edge="start" />
                                <ResizeHandle edge="end" />
                                <ProgressHandle />
                                <LinkHandle end="start" />
                                <LinkHandle end="finish" />
                            </Gantt.Bar>
                        </Gantt.TimelineCell>
                    </Gantt.Row>
                ),
            }),
        );
        settle();
        const all = [...container.querySelectorAll("*")];
        expect(all.length).toBeGreaterThan(20);
        for (const el of all)
            expect(el.getAttribute("data-gantt-part")).not.toBeNull();
        expect(container.textContent).toBe("");
        // no accessible name of its own
        for (const el of all) expect(el.getAttribute("aria-label")).toBeNull();
        const parts = new Set(
            all.map((el) => el.getAttribute("data-gantt-part")),
        );
        expect([...parts].sort()).toEqual(
            [
                "bar",
                "baseline",
                "cell",
                "link",
                "link-handle",
                "links",
                "progress",
                "progress-handle",
                "resize-handle",
                "root",
                "row",
                "rows",
                "scale",
                "scale-cell",
                "scale-row",
                "timeline-cell",
                "toggle",
            ].sort(),
        );
    });

    it("renders the previews only while their gesture runs", () => {
        const { container } = render(
            <Gantt.Root model={project(FEATURES)} host={host}>
                <Gantt.Rows>{() => null}</Gantt.Rows>
                <Gantt.Links>{() => null}</Gantt.Links>
                <DragPreview />
                <LinkPreview />
                <DropIndicator />
            </Gantt.Root>,
        );
        settle();
        for (const part of ["drag-preview", "link-preview", "drop-indicator"]) {
            expect(
                container.querySelector(`[data-gantt-part="${part}"]`),
            ).toBeNull();
        }
    });

    it("renders no link element while the link has no path", () => {
        // the summary collapsed: both ends of l1 are hidden, so it has no path
        const model = project();
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("link-path-by", { linkId: "l1" })).toBeUndefined();
        const { container } = render(
            <Gantt.Root model={model} host={host}>
                <svg aria-hidden="true">
                    <Gantt.Link linkId="l1" />
                </svg>
            </Gantt.Root>,
        );
        settle();
        expect(container.querySelector('[data-gantt-part="link"]')).toBeNull();
        expect(container.querySelector("path")).toBeNull();
        // expanded again: its path, on its element
        act(() => {
            model.run("task.set-expanded", { taskId: "p", expanded: true });
        });
        settle();
        expect(
            container
                .querySelector('[data-gantt-part="link"]')
                ?.getAttribute("d"),
        ).toMatch(/^M/);
    });
});
