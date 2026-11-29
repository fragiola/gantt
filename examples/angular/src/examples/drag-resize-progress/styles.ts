import type {
    BarState,
    CellState,
    RowState,
    ScaleCellState,
} from "@fragiola/gantt-angular";
import type { DragPreviewState } from "@fragiola/gantt-angular/drag";
import { cn } from "#/lib/cn";
import { isWeekend } from "../_kit/format";

// How drag-resize-progress looks: one class string (or state function) per part, read by the components. Colours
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
    "[--name:12rem] [--col:8rem] [--list:calc(var(--name)+var(--col))]",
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

/** An end of a bar: a thin strip at its edge, a resize cursor. */
export const resizeHandle = cn(
    "absolute inset-y-0 z-10 w-2 cursor-ew-resize",
    "data-[edge=start]:start-0 data-[edge=end]:end-0",
    "hover:bg-palette-contrast/20",
);

/** The progress handle: a small knob at the end of the done part. */
export const progressHandle = cn(
    "absolute -end-1.5 bottom-0 z-20 size-3 cursor-col-resize rounded-full",
    "border border-palette-line bg-palette-base opacity-0 group-hover/row:opacity-100",
);

/** The drag's preview: an outline over the candidate span, its dates above it. */
export const preview = (state: DragPreviewState) =>
    cn(
        "palette-blue rounded-(--gt-bar-radius) outline-2 outline-dashed outline-palette-accent -outline-offset-2",
        state.preview.refused && "palette-danger",
    );

export const previewLabel = cn(
    "palette-raised absolute -top-6 start-0 rounded-sm border border-palette-line bg-palette-base px-1.5 text-xs whitespace-nowrap text-palette-contrast shadow-sm",
);
