// The link commands (D7, D8): add, update, remove. A link joins two tasks or milestones; a
// self-link, a duplicate (same ends and type) and a cycle are refused.
import type { GanttLink } from "../document/types";
import {
    closesCycle,
    featureFieldIssues,
    successorsOf,
} from "../document/validate-gantt";
import type { Draft } from "../model/draft";
import { ID, LINK_FIELDS, obj, orNull } from "../schema/fragments";
import { freeze } from "../state/state";
import { defineCommand, fail, invalid, missing, ok, refuse } from "./define";
import { failed, lookup, permit } from "./rules";
import type { CommandResult, CoreCommands } from "./types";

type P<C extends keyof CoreCommands> = CoreCommands[C]["payload"];

const LINK_RESULT = obj({ linkId: ID }, ["linkId"]);

const successors = new WeakMap<readonly GanttLink[], Map<string, string[]>>();

/** Why `link` cannot join the draft's `links`, or `undefined`. */
function refusal(
    d: Draft,
    link: Omit<GanttLink, "id">,
    links: readonly GanttLink[],
    path: string,
): CommandResult<never> | undefined {
    for (const key of ["fromTaskId", "toTaskId"] as const) {
        const task = lookup(d, link[key], `${path}/${key}`);
        if (failed(task)) return task;
        if (task.type === "summary") return refuse("summary", task.id);
        const denied = permit(d, task, "linkable");
        if (denied) return denied;
    }
    if (link.fromTaskId === link.toTaskId) return refuse("self");
    if (
        links.some(
            (one) =>
                one.fromTaskId === link.fromTaskId &&
                one.toTaskId === link.toTaskId &&
                one.type === link.type,
        )
    ) {
        return refuse("duplicate");
    }
    let next = successors.get(links);
    if (!next) {
        next = successorsOf(links);
        successors.set(links, next);
    }
    const map = next;
    return closesCycle(
        link.fromTaskId,
        link.toTaskId,
        (id) => map.get(id) ?? [],
    )
        ? refuse("cycle")
        : undefined;
}

export const linkAdd = defineCommand({
    name: "link.add",
    description:
        "Adds a dependency from a predecessor to a successor task: finish-to-start (the successor starts after the predecessor finishes), start-to-start, finish-to-finish or start-to-finish. Refused for a summary, a self-link, a duplicate or a cycle.",
    payloadSchema: obj(
        {
            link: obj({ id: ID, ...LINK_FIELDS }, [
                "fromTaskId",
                "toTaskId",
                "type",
            ]),
        },
        ["link"],
    ),
    resultSchema: obj({ id: ID }, ["id"]),
    reduce({ link }: P<"link.add">, { d, f }) {
        const bad =
            invalid(featureFieldIssues(link, "links", f.installed, "/link")) ??
            refusal(d, link, d.links, "/link");
        if (bad) return bad;
        const id = link.id ?? d.ids.next("link", (id) => !!d.link(id));
        if (d.link(id))
            return fail("invalid_payload", "is a duplicate id", "/link/id");
        d.setLinks([...d.links, freeze({ ...link, id })]);
        return ok({ id });
    },
});

export const linkUpdate = defineCommand({
    name: "link.update",
    description: "Changes a link's type, or its lag (null removes it).",
    payloadSchema: obj(
        {
            linkId: ID,
            fields: obj({
                type: LINK_FIELDS.type,
                lag: orNull(LINK_FIELDS.lag),
            }),
        },
        ["linkId", "fields"],
    ),
    resultSchema: LINK_RESULT,
    reduce({ linkId, fields }: P<"link.update">, { d, f }) {
        const link = d.link(linkId);
        if (!link) return missing(linkId, "/linkId");
        const { lag, ...rest } = { ...link, ...fields };
        const next: GanttLink = lag == null ? rest : { ...rest, lag };
        const others = d.links.filter((one) => one !== link);
        const bad =
            invalid(
                featureFieldIssues(fields, "links", f.installed, "/fields"),
            ) ?? refusal(d, next, others, "");
        if (bad) return bad;
        d.setLinks(d.links.map((one) => (one === link ? freeze(next) : one)));
        return ok({ linkId });
    },
});

export const linkRemove = defineCommand({
    name: "link.remove",
    description: "Removes a dependency link.",
    payloadSchema: obj({ linkId: ID }, ["linkId"]),
    resultSchema: LINK_RESULT,
    reduce({ linkId }: P<"link.remove">, { d }) {
        const link = d.link(linkId);
        if (!link) return missing(linkId, "/linkId");
        const denied =
            permit(d, d.task(link.fromTaskId), "linkable") ??
            permit(d, d.task(link.toTaskId), "linkable");
        if (denied) return denied;
        d.setLinks(d.links.filter((one) => one !== link));
        return ok({ linkId });
    },
});
