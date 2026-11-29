// @fragiola/gantt: the framework-free core. The opt-in features each have their own entry
// (`@fragiola/gantt/<feature>`), which this one never imports.
export type { DatePart } from "./dates/parts";
export {
    formatPlainDate,
    type PlainDate,
    parsePlainDate,
} from "./dates/plain-date";
export type { ScaleUnit } from "./dates/units";
export type { ScaleCell, ScaleRow } from "./scale/cells";

export const FEATURE_KEYS = {} as const;
