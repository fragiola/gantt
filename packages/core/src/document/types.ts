// The v1 document (D3): tasks in a flat array, links between them, and the settings.
import type { ScaleRow } from "../scale/cells";

/** A task's type: a leaf with a start and an end, a summary with derived dates, or a point. */
export type TaskType = "task" | "summary" | "milestone";

/** A link's type: which end of the predecessor constrains which end of the successor. */
export type LinkType =
    | "finish-to-start"
    | "start-to-start"
    | "finish-to-finish"
    | "start-to-finish";

/**
 * The app's types registry: the data of a task, by its `kind`
 * (`{ kinds: { design: DesignData; build: BuildData } }`).
 */
export interface GanttTypes {
    readonly kinds?: { readonly [kind: string]: unknown };
}

/** The registry when the app declares none: any kind, any data. */
export interface AnyTypes extends GanttTypes {
    readonly kinds: { readonly [kind: string]: unknown };
}

type Kinds<T extends GanttTypes> = NonNullable<T["kinds"]>;

/** A task's `kind` and its `data`, narrowed by the registry. */
export type TaskKindData<T extends GanttTypes> = string extends keyof Kinds<T>
    ? { readonly kind?: string; readonly data?: unknown }
    : {
          [K in keyof Kinds<T>]: {
              readonly kind: K;
              readonly data?: Kinds<T>[K];
          };
      }[keyof Kinds<T>];

/** The permission flags of a task: absent, the task's `editable`, then `settings.readonly`, decide. */
export interface TaskFlags {
    readonly editable?: boolean;
    readonly movable?: boolean;
    readonly resizable?: boolean;
    readonly linkable?: boolean;
    readonly deletable?: boolean;
}

/** A task's own fields, but its kind and data. */
export interface TaskFields extends TaskFlags {
    readonly id: string;
    /** its parent, a summary; absent at the root */
    readonly parentId?: string;
    readonly type: TaskType;
    /** `YYYY-MM-DD` or RFC 3339; absent on a summary (derived) */
    readonly start?: string;
    /** exclusive; absent on a summary and a milestone */
    readonly end?: string;
    /** 0–1 */
    readonly progress?: number;
    /** default `true` */
    readonly expanded?: boolean;
    /** never moved by `scheduling()` */
    readonly manual?: boolean;
    /** with `baselines()` only */
    readonly baseline?: { readonly start: string; readonly end: string };
}

/** A task of the document. */
export type GanttTask<T extends GanttTypes = AnyTypes> = TaskFields &
    TaskKindData<T>;

/** A dependency link, from its predecessor to its successor. */
export interface GanttLink {
    readonly id: string;
    readonly fromTaskId: string;
    readonly toTaskId: string;
    readonly type: LinkType;
    /** signed minutes (working minutes with `workingTime()`); with `scheduling()` only */
    readonly lag?: number;
}

/** A range of the axis, `{ start, end }` as document values (exclusive end). */
export interface GanttRange {
    readonly start: string;
    readonly end: string;
}

/** The working time of `workingTime()` (D18). */
export interface WorkingTimeSettings {
    /** the working days of the week, 0 = Sunday */
    readonly weekdays: readonly number[];
    /** the working hours of a working day, `HH:mm`; the whole day when absent */
    readonly hours?: readonly { readonly from: string; readonly to: string }[];
    /** dates that differ from their weekday */
    readonly exceptions?: readonly {
        readonly date: string;
        readonly working: boolean;
        readonly hours?: readonly {
            readonly from: string;
            readonly to: string;
        }[];
    }[];
}

/** The document's settings, each optional. */
export interface GanttSettings {
    /** the display zone: an IANA name or `"UTC"` (default) */
    readonly timeZone?: string;
    /** BCP 47, for the scale's `Intl` parts (default `en-US`) */
    readonly locale?: string;
    /** 0 = Sunday (default 1, Monday) */
    readonly firstDayOfWeek?: number;
    /** the scale rows, top to bottom (default month over day) */
    readonly scales?: readonly ScaleRow[];
    /** pixels per cell of the lowest scale row (default 40) */
    readonly cellWidth?: number;
    /** pixels per row (default 36) */
    readonly rowHeight?: number;
    /** what moves and resizes snap to (default the lowest scale row) */
    readonly snap?: ScaleRow;
    /** the span shown; derived from the tasks when absent */
    readonly range?: GanttRange;
    /** refuses every editing command */
    readonly readonly?: boolean;
    /** with `workingTime()` only */
    readonly workingTime?: WorkingTimeSettings;
}

/** The v1 document. */
export interface GanttDocument<T extends GanttTypes = AnyTypes> {
    readonly version: 1;
    readonly tasks: readonly GanttTask<T>[];
    readonly links?: readonly GanttLink[];
    readonly settings?: GanttSettings;
}
