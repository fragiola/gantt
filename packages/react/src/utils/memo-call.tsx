// A collection part's per-entity call of the app's children function, memoised on the function and
// the entity's identity-preserving arguments (components/primitives.md, the identity contract):
// it runs again when an argument or the function changes, so app state the function closes over
// is never stale. A stable function (`useCallback`, or one declared outside the component)
// re-renders only the entities that changed. Shaped like Calendar's (fragiola/calendar,
// packages/react/src/utils/memo-call.tsx), same author and licence.
import * as React from "react";

interface MemoCallProps {
    render: (...args: never[]) => React.ReactNode;
    args: readonly unknown[];
}

/** @internal `render(...args)`, called again only when `render` or an argument changed */
export const MemoCall = React.memo(
    function MemoCall({ render, args }: MemoCallProps) {
        return <>{(render as (...a: unknown[]) => React.ReactNode)(...args)}</>;
    },
    (a, b) =>
        a.render === b.render &&
        a.args.length === b.args.length &&
        a.args.every((arg, i) => Object.is(arg, b.args[i])),
);
