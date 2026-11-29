// The part attribute records (D24): what every adapter spreads on a part's element, computed from
// the model alone (a server render and the first render have them). `data-gantt-part` names the
// part, `data-gantt-path` places a row or a bar in the tree, ids and dates are data, and boolean
// state is present (`""`) or absent. A record equal to the last one for the same part is the same
// object, so an adapter re-renders only the parts that changed.

import type { ScaleUnit } from "../dates/units";
import { formatDay, formatTime } from "../dates/values";
import type { Attributes } from "../features/define-feature";
import type { Queries } from "../state/queries";
import { freeze } from "../state/state";

/** `rec`, or the last record kept under `key` when it holds the same entries. */
export function stable(
    kept: Map<string, Attributes>,
    key: string,
    rec: Record<string, string>,
): Attributes {
    const last = kept.get(key);
    const keys = Object.keys(rec);
    if (
        last &&
        Object.keys(last).length === keys.length &&
        keys.every((k) => last[k] === rec[k])
    ) {
        return last;
    }
    kept.set(key, freeze(rec));
    return rec;
}

const records = new WeakMap<Queries, Map<string, Attributes>>();

const PART = "data-gantt-part";

/** The record of a part: `kind` is the `get` key, `p` its payload. */
export function attributes(
    q: Queries,
    kind: string,
    p: Record<string, unknown>,
): Attributes | undefined {
    const kept = records.get(q) ?? new Map<string, Attributes>();
    records.set(q, kept);
    const keep = (key: string) => stable(kept, key, rec);
    const dv = q.derived();
    const state = dv.state;
    const features = q.composed.list;
    const rec: Record<string, string> = {};
    if (kind === "root-attributes") {
        rec[PART] = "root";
        rec.role = "treegrid";
        rec["aria-rowcount"] = String(
            dv.rows().length + dv.settings().scales.length,
        );
        if (dv.settings().readonly) rec["data-readonly"] = "";
        for (const f of features)
            f.attributes?.root?.(rec, undefined, state, q);
        return keep(kind);
    }
    if (kind === "cell-attributes-by") {
        const start = p.start as number;
        const end = p.end as number;
        const unit = p.unit as ScaleUnit;
        rec[PART] = "scale-cell";
        rec["data-date"] = formatDay(start);
        if (unit === "hour") rec["data-time"] = formatTime(start);
        rec["data-unit"] = unit;
        const today = q.today();
        if (formatDay(start) <= today && today <= formatDay(end - 1)) {
            rec["data-today"] = "";
        }
        for (const f of features)
            f.attributes?.cell?.(rec, { start, end }, state, q);
        return keep(`${kind}|${unit}|${start}|${end}`);
    }
    if (kind === "link-attributes-by") {
        const link = q.link(p.linkId as string);
        if (!link) return undefined;
        rec[PART] = "link";
        rec["data-link-id"] = link.id;
        rec["data-link-type"] = link.type;
        for (const f of features) f.attributes?.link?.(rec, link.id, state, q);
        return keep(`${kind}|${link.id}`);
    }
    const taskId = p.taskId as string;
    const task = q.task(taskId);
    const index = dv.rowIndex(taskId);
    const row = dv.rows()[index];
    if (!task || !row) return undefined;
    const isRow = kind === "row-attributes-by";
    rec[PART] = isRow ? "row" : "bar";
    rec["data-task-id"] = taskId;
    rec["data-gantt-path"] = row.path;
    if (isRow) {
        rec.role = "row";
        rec["aria-rowindex"] = String(index + 1 + dv.settings().scales.length);
        rec["aria-level"] = String(row.level);
        rec["aria-posinset"] = String(row.posinset);
        rec["aria-setsize"] = String(row.setsize);
        if (row.expandable) {
            const open = task.expanded !== false;
            rec["aria-expanded"] = String(open);
            if (open) rec["data-expanded"] = "";
        }
    }
    if (task.type !== "task") rec[`data-${task.type}`] = "";
    if (!(task.editable ?? !dv.settings().readonly)) rec["data-readonly"] = "";
    for (const f of features) {
        (isRow ? f.attributes?.row : f.attributes?.bar)?.(
            rec,
            taskId,
            state,
            q,
        );
    }
    return keep(`${kind}|${taskId}`);
}
