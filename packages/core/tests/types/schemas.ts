// Type fixtures (compiled by `pnpm typecheck`, never run): each command's hand-written JSON Schema,
// read back as a type with FromSchema, is the command's payload type and result type, and the
// document's schema is the document input type. A schema that drifts from its type fails the
// typecheck. Shaped like Calendar's (fragiola/calendar, packages/core/tests/types/schemas.ts), same
// author and licence.
import type { linkAdd, linkRemove, linkUpdate } from "../../src/commands/link";
import type { settingsSet, viewSetRange } from "../../src/commands/settings";
import type {
    taskAdd,
    taskMove,
    taskRemove,
    taskResize,
    taskSetData,
    taskSetExpanded,
    taskSetFlags,
    taskSetProgress,
    taskUpdate,
} from "../../src/commands/task";
import type { CoreCommands } from "../../src/commands/types";
import type { GANTT_SCHEMA } from "../../src/document/schema";
import type { GanttDocumentInput } from "../../src/model/gantt-model";
import type { FromSchema } from "../../src/schema/from-schema";

/** Mutually assignable, with the same keys. */
export type Same<A, B> = [A] extends [B]
    ? [B] extends [A]
        ? [keyof A] extends [keyof B]
            ? [keyof B] extends [keyof A]
                ? true
                : false
            : false
        : false
    : false;

type Check<
    C extends keyof CoreCommands,
    D extends { payloadSchema: unknown; resultSchema: unknown },
> = [
    Same<FromSchema<D["payloadSchema"]>, CoreCommands[C]["payload"]>,
    Same<FromSchema<D["resultSchema"]>, CoreCommands[C]["result"]>,
];

/** Compiles only when every entry is `[true, true]`. `batch` is checked by its own tests. */
export const schemasMatchTypes: [
    Check<"task.add", typeof taskAdd>,
    Check<"task.update", typeof taskUpdate>,
    Check<"task.move", typeof taskMove>,
    Check<"task.resize", typeof taskResize>,
    Check<"task.set-progress", typeof taskSetProgress>,
    Check<"task.remove", typeof taskRemove>,
    Check<"task.set-expanded", typeof taskSetExpanded>,
    Check<"task.set-data", typeof taskSetData>,
    Check<"task.set-flags", typeof taskSetFlags>,
    Check<"link.add", typeof linkAdd>,
    Check<"link.update", typeof linkUpdate>,
    Check<"link.remove", typeof linkRemove>,
    Check<"settings.set", typeof settingsSet>,
    Check<"view.set-range", typeof viewSetRange>,
] = [
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
    [true, true],
];

/** The document schema is the document input type. */
export const documentMatchesType: Same<
    FromSchema<typeof GANTT_SCHEMA>,
    GanttDocumentInput
> = true;
