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
            `invalid gantt document: ${issues
                .slice(0, 3)
                .map((issue) => `${issue.path || "/"} ${issue.message}`)
                .join("; ")}`,
        );
        this.name = "GanttValidationError";
        this.issues = issues;
    }
}

let owned: Map<string, [string, string][]> | undefined;

/** The issues of fields owned by a feature that is not installed. */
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
                for (const key of keys[k] ?? []) {
                    owned.set(k, [...(owned.get(k) ?? []), [feature, key]]);
                }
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

/** The issues of one task's own fields (its dates by its type), at `path`. */
export function taskIssues(
    task: GanttTask,
    path: string,
    zone: string,
    issues: ValidationIssue[] = [],
): ValidationIssue[] {
    const push = (key: string, message: string) =>
        issues.push({ path: at(path, key), message });
    const date = (key: "start" | "end") => {
        const text = task[key];
        if (text === undefined) return undefined;
        const value = parseValue(text, zone);
        if (value === undefined)
            push(key, "must be a date YYYY-MM-DD or an RFC 3339 date-time");
        return value;
    };
    if (task.type === "summary") {
        for (const key of ["start", "end"] as const) {
            if (task[key] !== undefined) push(key, "is derived on a summary");
        }
        return issues;
    }
    const start = date("start");
    if (task.start === undefined) push("start", "is required");
    if (task.type === "milestone") {
        if (task.end !== undefined)
            push("end", "is not allowed on a milestone");
        return issues;
    }
    const end = date("end");
    if (task.end === undefined) push("end", "is required");
    if (start !== undefined && end !== undefined && end <= start) {
        push("end", "must be after start");
    }
    const baseline = task.baseline;
    if (baseline) {
        const s = parseValue(baseline.start, zone);
        const e = parseValue(baseline.end, zone);
        if (s === undefined || e === undefined || e < s) {
            push("baseline", "must be a valid range");
        }
    }
    return issues;
}

/**
 * Whether linking `from` → `to` closes a cycle: a DFS from the successor over the links, O(the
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
        if (seen.has(id)) continue;
        seen.add(id);
        stack.push(...successors(id));
    }
    return false;
}

/** The successors of every task over a list of links. */
export function successorsOf(
    links: readonly GanttLink[],
): Map<string, string[]> {
    const next = new Map<string, string[]>();
    for (const link of links) {
        const list = next.get(link.fromTaskId);
        if (list) list.push(link.toTaskId);
        else next.set(link.fromTaskId, [link.toTaskId]);
    }
    return next;
}

/** The issues of settings (their shapes already checked), at `path`. */
export function settingsIssues(
    settings: Record<string, unknown>,
    installed: ReadonlySet<string>,
    path: string,
): ValidationIssue[] {
    const issues = featureFieldIssues(settings, "settings", installed, path);
    const zone = (settings.timeZone as string | undefined) ?? "UTC";
    if (!isTimeZone(zone)) {
        issues.push({
            path: `${path}/timeZone`,
            message: "is not a known time zone",
        });
        return issues;
    }
    if (typeof settings.locale === "string") {
        try {
            Intl.DateTimeFormat.supportedLocalesOf(settings.locale);
        } catch {
            issues.push({
                path: `${path}/locale`,
                message: "is not a BCP 47 locale",
            });
        }
    }
    const range = settings.range as { start: string; end: string } | undefined;
    if (range && !rangeOk(range, zone)) {
        issues.push({
            path: `${path}/range`,
            message: "must be a valid range",
        });
    }
    if (Array.isArray(settings.scales) && settings.scales.length === 0) {
        issues.push({ path: `${path}/scales`, message: "must not be empty" });
    }
    return issues;
}

/** Whether a range's values are valid and its end after its start. */
export function rangeOk(
    range: { start: string; end: string },
    zone: string,
): boolean {
    const s = parseValue(range.start, zone);
    const e = parseValue(range.end, zone);
    return s !== undefined && e !== undefined && e > s;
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
    const byId = new Map<string, GanttTask>();
    for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i] as GanttTask;
        const path = `/tasks/${i}`;
        featureFieldIssues(task, "tasks", installed, path, issues);
        taskIssues(task, path, zone, issues);
        if (task.id !== undefined) {
            if (byId.has(task.id)) {
                issues.push({
                    path: `${path}/id`,
                    message: "is a duplicate id",
                });
            }
            byId.set(task.id, task);
        }
    }
    // each task reaches the root through summaries: a walk up stops at a task already known to
    // (O(n) in all), and one longer than the tasks is a cycle
    const rooted = new Set<string>();
    for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i] as GanttTask;
        if (task.parentId === undefined) continue;
        const path = `/tasks/${i}/parentId`;
        const parent = byId.get(task.parentId);
        if (!parent) {
            issues.push({ path, message: "is not a task" });
            continue;
        }
        if (parent.type !== "summary") {
            issues.push({ path, message: "is not a summary" });
        }
        let up: GanttTask | undefined = parent;
        let steps = 0;
        while (
            up?.parentId !== undefined &&
            !rooted.has(up.id) &&
            steps++ <= tasks.length
        ) {
            up = byId.get(up.parentId);
        }
        if (steps > tasks.length)
            issues.push({ path, message: "makes a parent cycle" });
        else rooted.add(task.id);
    }
    const keys = new Set<string>();
    const linkIds = new Set<string>();
    const accepted: [GanttLink, number][] = [];
    links.forEach((link, i) => {
        const path = `/links/${i}`;
        featureFieldIssues(link, "links", installed, path, issues);
        if (link.id !== undefined) {
            if (linkIds.has(link.id)) {
                issues.push({
                    path: `${path}/id`,
                    message: "is a duplicate id",
                });
            }
            linkIds.add(link.id);
        }
        let ok = true;
        for (const key of ["fromTaskId", "toTaskId"] as const) {
            const task = byId.get(link[key]);
            if (!task || task.type === "summary") {
                ok = false;
                issues.push({
                    path: `${path}/${key}`,
                    message: task
                        ? "is a summary (links join tasks and milestones)"
                        : "is not a task",
                });
            }
        }
        if (link.fromTaskId === link.toTaskId) {
            ok = false;
            issues.push({ path, message: "links a task to itself" });
        }
        const key = `${link.fromTaskId}\n${link.toTaskId}\n${link.type}`;
        if (keys.has(key)) {
            ok = false;
            issues.push({ path, message: "is a duplicate link" });
        }
        keys.add(key);
        if (ok) accepted.push([link, i]);
    });
    const cycle = cycleLink(accepted);
    if (cycle !== undefined) {
        issues.push({
            path: `/links/${cycle}`,
            message: "makes a dependency cycle",
        });
    }
    return issues;
}

/**
 * The index of a link closing a dependency cycle, if any: Kahn's algorithm over every link
 * (O(T + L)), then a walk among the tasks it could not order, which must meet itself.
 */
function cycleLink(links: readonly [GanttLink, number][]): number | undefined {
    const out = new Map<string, [GanttLink, number][]>();
    const indegree = new Map<string, number>();
    for (const entry of links) {
        const { fromTaskId: from, toTaskId: to } = entry[0];
        const list = out.get(from);
        if (list) list.push(entry);
        else out.set(from, [entry]);
        indegree.set(to, (indegree.get(to) ?? 0) + 1);
        if (!indegree.has(from)) indegree.set(from, 0);
    }
    const ready = [...indegree].filter(([, n]) => n === 0).map(([id]) => id);
    for (let id = ready.pop(); id !== undefined; id = ready.pop()) {
        indegree.delete(id);
        for (const [link] of out.get(id) ?? []) {
            const n = (indegree.get(link.toTaskId) ?? 1) - 1;
            indegree.set(link.toTaskId, n);
            if (n === 0) ready.push(link.toTaskId);
        }
    }
    if (indegree.size === 0) return undefined;
    const into = new Map<string, [GanttLink, number][]>();
    for (const entry of links) {
        const back = into.get(entry[0].toTaskId);
        if (back) back.push(entry);
        else into.set(entry[0].toTaskId, [entry]);
    }
    // every task left has a predecessor left: walking back through them meets a task again
    let [id] = indegree.keys();
    const seen = new Set<string>();
    while (id !== undefined) {
        seen.add(id);
        const step: [GanttLink, number] | undefined = into
            .get(id)
            ?.find(([link]) => indegree.has(link.fromTaskId));
        if (!step) return undefined;
        if (seen.has(step[0].fromTaskId)) return step[1];
        id = step[0].fromTaskId;
    }
    return undefined;
}
