// The v1 document's JSON Schema (D3): the shapes; `validate-gantt.ts` adds the rules a schema
// cannot say (dates, references, cycles, features).
import {
    arr,
    ID,
    LINK_FIELDS,
    obj,
    SETTINGS_FIELDS,
    TASK_FIELDS,
} from "../schema/fragments";

export const GANTT_SCHEMA = obj(
    {
        version: { const: 1 },
        tasks: arr(obj({ id: ID, parentId: ID, ...TASK_FIELDS }, ["type"])),
        links: arr(
            obj({ id: ID, ...LINK_FIELDS }, ["fromTaskId", "toTaskId", "type"]),
        ),
        settings: obj(SETTINGS_FIELDS),
    },
    ["version", "tasks"],
);
