// The document's rules (D3), after its schema: dates by task type, references, parents and cycles,
// and the fields of features that are not installed. Every problem is an issue at its JSON path;
// nothing is repaired.
import { parseValue } from "../dates/values";
import { isTimeZone } from "../dates/zone";
import { FEATURE_KEYS, requires } from "../features/keys";
import type { ValidationIssue } from "../schema/json-schema";
import { at, isObject, validate } from "../schema/validate";
import { GANTT_SCHEMA } from "./schema";
import type { GanttLink, GanttTask } from "./types";

/** Thrown by `createGanttModel` for an invalid document: every issue, each with its JSON path. */
export class GanttValidationError extends Error {
    readonly issues: readonly ValidationIssue[];
    constructor(issues: readonly ValidationIssue[]) {
        super(
            `invalid gantt document: ${issues.map((i) => `${i.path} ${i.message}`).join("; ")}`,
        );
        this.name = "GanttValidationError";
        this.issues = issues;
    }
}

/** The fields each feature owns, by kind: built on first use. */
let owned: Map<string, [string, string][]> | undefined;

/** The issues of fields owned by a feature that is not installed, into `issues`. */
export function featureFieldIssues(
    value: object,
    kind: "tasks" | "links" | "settings",
    installed: ReadonlySet<string>,
    path: string,
    issues: ValidationIssue[] = [],
): ValidationIssue[] {
    if (!owned) {
        owned = new Map();
        for (const [feature, keys] of Object.entries(FEATURE_KEYS)) {
            for (const k of ["tasks", "links", "settings"] as const) {
                for (const key of keys[k] ?? [])
                    owned.set(k, [...(owned.get(k) ?? []), [feature, key]]);
            }
        }
    }
    for (const [feature, key] of owned.get(kind) ?? []) {
        if (key in value && !installed.has(feature)) {
            issues.push({ path: at(path, key), message: requires(feature) });
        }
    }
    return issues;
}

/** Whether a range's values are valid and its end after its start. */
export const rangeOk = (
    range: { start: string; end: string },
    zone: string,
): boolean =>
    (parseValue(range.end, zone) ?? 0) >
    (parseValue(range.start, zone) ?? Number.POSITIVE_INFINITY);

/** The issues of one task's own fields (its dates by its type), at `path`, into `issues`. */
export function taskIssues(
    task: GanttTask,
    path: string,
    zone: string,
    issues: ValidationIssue[] = [],
): ValidationIssue[] {
    const push = (key: string, message: string) =>
        issues.push({ path: at(path, key), message });
    const { type, baseline } = task;
    let from: number | undefined;
    for (const key of ["start", "end"] as const) {
        const text = task[key];
        const value = text === undefined ? undefined : parseValue(text, zone);
        if (text === undefined) {
            if (type === "task" || (key === "start" && type === "milestone"))
                push(key, "is required");
        } else if (type === "summary") push(key, "is derived on a summary");
        else if (key === "end" && type === "milestone")
            push(key, "is not allowed on a milestone");
        else if (value === undefined)
            push(key, "must be a date YYYY-MM-DD or an RFC 3339 date-time");
        else if (key === "end" && from !== undefined && value <= from)
            push(key, "must be after start");
        from = value;
    }
    if (
        baseline &&
        (parseValue(baseline.end, zone) ?? 0) <
            (parseValue(baseline.start, zone) ?? Infinity)
    ) {
        push("baseline", "must be a valid range");
    }
    return issues;
}

/** The issues of settings (their shapes already checked), at `path`. */
export function settingsIssues(
    settings: Record<string, unknown>,
    installed: ReadonlySet<string>,
    path: string,
): ValidationIssue[] {
    const issues = featureFieldIssues(settings, "settings", installed, path);
    const push = (key: string, message: string) =>
        issues.push({ path: at(path, key), message });
    try {
        if (settings.locale)
            Intl.DateTimeFormat.supportedLocalesOf(settings.locale as string);
    } catch {
        push("locale", "is not a BCP 47 locale");
    }
    const zone = (settings.timeZone as string | undefined) ?? "UTC";
    if (!isTimeZone(zone)) push("timeZone", "is not a known time zone");
    else if (
        settings.range &&
        !rangeOk(settings.range as { start: string; end: string }, zone)
    ) {
        push("range", "must be a valid range");
    }
    if ((settings.scales as unknown[] | undefined)?.length === 0)
        push("scales", "must not be empty");
    return issues;
}

/**
 * Whether linking `from` → `to` closes a cycle: a walk from the successor over the links, O(the
 * tasks it reaches).
 */
export function closesCycle(
    from: string,
    to: string,
    successors: (taskId: string) => readonly string[],
): boolean {
    const seen = new Set<string>();
    const stack = [to];
    for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
        if (id === from) return true;
        if (!seen.has(id)) {
            seen.add(id);
            stack.push(...successors(id));
        }
    }
    return false;
}

/** The successors of every task over a list of links. */
export function successorsOf(
    links: readonly GanttLink[],
): Map<string, string[]> {
    const next = new Map<string, string[]>();
    for (const { fromTaskId, toTaskId } of links) {
        const list = next.get(fromTaskId);
        if (list) list.push(toTaskId);
        else next.set(fromTaskId, [toTaskId]);
    }
    return next;
}

/** Every problem of a document for a model with `installed` features. */
export function documentIssues(
    json: unknown,
    installed: ReadonlySet<string>,
): ValidationIssue[] {
    const issues = validate(GANTT_SCHEMA, json);
    if (issues.length > 0 || !isObject(json)) return issues;
    const tasks = json.tasks as GanttTask[];
    const links = (json.links ?? []) as GanttLink[];
    const settings = (json.settings ?? {}) as Record<string, unknown>;
    issues.push(...settingsIssues(settings, installed, "/settings"));
    const zone = (settings.timeZone as string | undefined) ?? "UTC";
    if (!isTimeZone(zone)) return issues;
    const push = (path: string, message: string) =>
        issues.push({ path, message });
    const byId = new Map<string, GanttTask>();
    tasks.forEach((task, i) => {
        const path = `/tasks/${i}`;
        featureFieldIssues(task, "tasks", installed, path, issues);
        taskIssues(task, path, zone, issues);
        if (byId.has(task.id)) push(`${path}/id`, "is a duplicate id");
        if (task.id !== undefined) byId.set(task.id, task);
    });
    // each task reaches the root through summaries: a walk up stops at a task known to (O(n)), and
    // one longer than the tasks is a cycle
    const rooted = new Set<string>();
    tasks.forEach((task, i) => {
        if (task.parentId === undefined) return;
        const path = `/tasks/${i}/parentId`;
        let up = byId.get(task.parentId);
        if (!up) {
            push(path, "is not a task");
            return;
        }
        if (up.type !== "summary") push(path, "is not a summary");
        let steps = 0;
        while (
            up?.parentId !== undefined &&
            !rooted.has(up.id) &&
            steps++ <= tasks.length
        ) {
            up = byId.get(up.parentId);
        }
        if (steps > tasks.length) push(path, "makes a parent cycle");
        else rooted.add(task.id);
    });
    const keys = new Set<string>();
    const ids = new Set<string>();
    const out = new Map<string, [GanttLink, number][]>();
    const indegree = new Map<string, number>();
    links.forEach((link, i) => {
        const path = `/links/${i}`;
        const { id, fromTaskId: from, toTaskId: to } = link;
        featureFieldIssues(link, "links", installed, path, issues);
        if (ids.has(id)) push(`${path}/id`, "is a duplicate id");
        if (id !== undefined) ids.add(id);
        const before = issues.length;
        for (const key of ["fromTaskId", "toTaskId"] as const) {
            const task = byId.get(link[key]);
            if (task?.type === "summary")
                push(
                    `${path}/${key}`,
                    "is a summary (links join tasks and milestones)",
                );
            if (!task) push(`${path}/${key}`, "is not a task");
        }
        const key = `${from}\n${to}\n${link.type}`;
        if (from === to) push(path, "links a task to itself");
        else if (keys.has(key)) push(path, "is a duplicate link");
        keys.add(key);
        if (issues.length > before) return;
        const list = out.get(from);
        if (list) list.push([link, i]);
        else out.set(from, [[link, i]]);
        indegree.set(to, (indegree.get(to) ?? 0) + 1);
        if (!indegree.has(from)) indegree.set(from, 0);
    });
    // Kahn's algorithm over every link (O(T + L)); the tasks it cannot order are on a cycle or after
    // one: walking back through them meets a task again, on the link that closes the cycle
    const ready = [...indegree].filter(([, n]) => n === 0).map(([id]) => id);
    for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
        indegree.delete(id);
        for (const [{ toTaskId }] of out.get(id) ?? []) {
            const n = (indegree.get(toTaskId) ?? 1) - 1;
            indegree.set(toTaskId, n);
            if (n === 0) ready.push(toTaskId);
        }
    }
    let [id] = indegree.keys();
    if (id === undefined) return issues;
    // each unordered task's first link from another one, built once for the walk
    const incoming = new Map<string, readonly [GanttLink, number]>();
    for (const list of out.values())
        for (const entry of list) {
            const { fromTaskId, toTaskId } = entry[0];
            if (indegree.has(fromTaskId) && !incoming.has(toTaskId))
                incoming.set(toTaskId, entry);
        }
    const seen = new Set<string>();
    while (id !== undefined && !seen.has(id)) {
        seen.add(id);
        const into = incoming.get(id);
        if (into && seen.has(into[0].fromTaskId))
            push(`/links/${into[1]}`, "makes a dependency cycle");
        id = into?.[0].fromTaskId;
    }
    return issues;
}
