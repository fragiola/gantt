import type {
    BarState,
    CellState,
    RowState,
    ScaleCellState,
} from "@fragiola/gantt-angular";
import { cn } from "#/lib/cn";
import { isWeekend } from "../_kit/format";

// How display-modes looks: one class string (or state function) per part, read by the components. Colours
// come from the palette roles, sizes and shapes from the theme's --gt-* tokens (the row height is
// the model's: `useThemeRowHeight` hands it the theme's). The task list is `--list` wide (its name
// column `--name`, each other column `--col`): its cells and the scale's list header are sticky at
// the inline start, with an opaque background.

export const page = cn(
    "palette-surface flex h-full min-h-0 flex-col gap-3 bg-palette-base p-4 text-palette-contrast",
    "font-(family-name:--gt-font) text-(length:--gt-size)",
);

export const toolbar = "flex flex-wrap items-center gap-2";

export const title = "me-auto text-base font-semibold";

export const status = "min-h-5 text-sm text-palette-accent/85";

export const button = cn(
    "palette-raised inline-flex h-8 items-center gap-1.5 rounded-(--gt-radius) border border-palette-line bg-palette-base px-3 text-sm",
    "hover:bg-palette-soft focus-visible:outline-(length:--gt-focus-width) focus-visible:outline-palette-ring",
    "disabled:opacity-50",
);

export const icon = "size-4";

const line =
    "border-(color:--gt-line) [border-style:var(--gt-grid-style)] border-0";

const focusRing =
    "outline-none focus-visible:outline-(length:--gt-focus-width) focus-visible:-outline-offset-2 focus-visible:outline-palette-ring";

export const root = cn(
    "palette-raised min-h-0 flex-1 bg-palette-base text-palette-contrast shadow-(--gt-shadow)",
    "[--list:var(--name)]",
    "rounded-(--gt-radius) border-(length:--gt-grid-width)",
    line,
    "[border-style:var(--gt-grid-style)] outline-none",
);

export const scale = cn(
    "bg-palette-base",
    line,
    "border-b-(length:--gt-grid-width)",
);

export const scaleRow = "flex h-7";

export const listHeader = cn(
    "sticky start-0 z-10 flex w-(--name) shrink-0 items-center bg-palette-base px-3 text-xs text-palette-accent/85",
    "font-(weight:--gt-header-weight) [text-transform:var(--gt-header-case)]",
    line,
    "border-e-(length:--gt-grid-width)",
);

/** A lower scale row's place for the list: as wide as the list, no header of its own. */
export const listSpacer = cn(
    "sticky start-0 z-10 w-(--list) shrink-0 bg-palette-base",
    line,
    "border-e-(length:--gt-grid-width)",
);

/** A column header of the list after the name's (placed by `column`). */
export const columnHeader = cn(
    "sticky z-10 flex w-(--col) shrink-0 items-center bg-palette-base px-2 text-xs text-palette-accent/85",
    "font-(weight:--gt-header-weight) [text-transform:var(--gt-header-case)]",
    line,
    "border-e-(length:--gt-grid-width)",
);

/** Where the list's `n`th column after the name sticks: after the name and the columns before it. */
export const column = (n: number) => ({
    insetInlineStart: `calc(var(--name) + ${n - 1} * var(--col))`,
});

/** A list cell after the name's. */
export const dataCell = (state: CellState) =>
    cn(
        "flex w-(--col) items-center overflow-hidden bg-palette-base px-2 text-xs whitespace-nowrap text-palette-accent/85 tabular-nums",
        line,
        "border-e-(length:--gt-grid-width)",
        state.selected && "shadow-[inset_0_0_0_100vmax_var(--gt-selected-bg)]",
        focusRing,
    );

export const scaleCell = (state: ScaleCellState) =>
    cn(
        "flex items-center overflow-hidden px-1.5 text-xs whitespace-nowrap text-palette-accent/85",
        "font-(weight:--gt-header-weight) [text-transform:var(--gt-header-case)]",
        "border-(color:--gt-line) border-0 border-e-(length:--gt-grid-width) [border-inline-end-style:var(--gt-grid-style)]",
        state.cell.unit === "day" && "justify-center",
        (isWeekend(state.cell) || state.nonWorking) && "bg-(--gt-weekend-bg)",
        state.today && "bg-(--gt-today-bg) text-palette-contrast",
    );

export const row = (state: RowState) =>
    cn(
        "group/row text-sm",
        line,
        "border-b-(length:--gt-grid-width)",
        state.selected ? "bg-(--gt-selected-bg)" : "hover:bg-(--gt-hover-bg)",
    );

export const nameCell = (state: CellState) =>
    cn(
        "flex w-(--name) items-center gap-1 overflow-hidden bg-palette-base pe-2 whitespace-nowrap",
        line,
        "border-e-(length:--gt-grid-width)",
        state.summary && "font-semibold",
        // opaque over the bars it covers: the selection's tint is an inset shadow over the base
        state.selected && "shadow-[inset_0_0_0_100vmax_var(--gt-selected-bg)]",
        focusRing,
    );

/** The list's indentation: a level's step. */
export const indent = (state: CellState) => ({
    paddingInlineStart: `${0.25 + (state.level - 1) * 1.25}rem`,
});

export const toggle = cn(
    "grid size-5 shrink-0 cursor-pointer place-items-center rounded-sm text-palette-accent/85 hover:bg-palette-soft",
    "data-disabled:invisible [&>svg]:size-4 [&>svg]:transition-transform [&>svg]:duration-(--gt-motion)",
    "data-expanded:[&>svg]:rotate-90 rtl:not-data-expanded:[&>svg]:rotate-180",
);

export const name = "truncate";

export const timeline = cn("h-full", focusRing);

export const bar = (state: BarState) =>
    cn(
        "inset-y-0 my-auto",
        state.milestone
            ? "h-(--gt-milestone-size) overflow-visible"
            : state.summary
              ? "palette-purple h-2 bg-(--gt-summary-bg)"
              : cn(
                    "palette-blue h-(--gt-bar-height) rounded-(--gt-bar-radius) bg-(--gt-bar-bg) text-(--gt-bar-fg)",
                    "border border-palette-line",
                ),
        state.critical && "palette-danger",
        state.selected && "ring-2 ring-palette-ring",
        (state.dragging || state.grabbed) && "opacity-80 shadow-md",
        state.refused && "palette-danger",
    );

/** A milestone's mark, centred on its date (its bar is that point). */
export const diamond = cn(
    "palette-orange absolute start-0 top-0 size-(--gt-milestone-size) -translate-x-1/2 rotate-45 bg-(--gt-bar-bg)",
    "rtl:translate-x-1/2 border border-palette-line",
);

export const progress =
    "absolute start-0 bottom-0 h-(--gt-progress-height) rounded-(--gt-bar-radius) bg-(--gt-progress-bg)";

export const links = "overflow-visible";

export const arrow = "fill-(--gt-link-color)";

export const link = cn(
    "fill-none stroke-(--gt-link-color) [stroke-width:var(--gt-link-width)] [stroke-dasharray:var(--gt-link-dash)]",
);

/** The chart and its resizer: the resizer is laid over the list's edge. */
export const frame = "relative flex min-h-0 flex-1 flex-col";

/** The separator: a strip over the list's edge, a column-resize cursor. */
export const resizer = cn(
    "absolute inset-y-0 z-30 -ms-1.5 w-3 cursor-col-resize touch-none outline-none",
    "after:absolute after:inset-y-0 after:start-1/2 after:w-0.5 after:bg-palette-accent/0",
    "hover:after:bg-palette-accent/40 focus-visible:after:bg-palette-ring",
);

/** The modes hide parts by their part attribute: the list's cells, or the timeline's parts. */
export const chartRoot = cn(
    root,
    "data-[mode=chart]:[--name:0px] data-[mode=chart]:[&_[data-gantt-part=cell]]:hidden",
    "data-[mode=chart]:[&_[role=columnheader]:not([data-gantt-part])]:hidden",
    "data-[mode=list]:[&_[data-gantt-part=timeline-cell]]:hidden",
    "data-[mode=list]:[&_[data-gantt-part=scale-cell]]:hidden",
    "data-[mode=list]:[&_[data-gantt-part=links]]:hidden",
);
