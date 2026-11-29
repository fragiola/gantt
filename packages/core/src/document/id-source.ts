// Ids for what a document or a command gives without one (D3, D25): the app's `createId`, or a
// counter per model; an id already taken gets a counter suffix. No global `crypto`.

/** Makes an id for a new entity (`"task"` or `"link"`). */
export type CreateId = (kind: "task" | "link") => string;

/** The model's id source: generates ids not taken yet. */
export interface IdSource {
    next(kind: "task" | "link", taken: (id: string) => boolean): string;
    clone(): IdSource;
}

export function idSource(create?: CreateId, counter = 0): IdSource {
    return {
        next(kind, taken) {
            let id = create ? create(kind) : `${kind}-${++counter}`;
            while (taken(id)) id = `${create ? id : kind}-${++counter}`;
            return id;
        },
        clone: () => idSource(create, counter),
    };
}
