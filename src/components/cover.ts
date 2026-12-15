import type { ReactNode } from "react";

/**
 * Where a covered part sits: `className` places the cover in its parent, `contentClassName` lays out the covered children
 * inside it. `compact`: a repeat of a cover higher on the same page, drawn as a short one-line panel.
 */
export type CoverLayout = { className?: string; contentClassName?: string; compact?: boolean };

/**
 * A slot a page fills to lay something over one named part of a tool (the free-account cover, `FreeCover` in
 * `features/explore`), so a component here never imports a feature. It returns `node` as it is when there is nothing to
 * cover; `layout` matters only when it wraps `node`.
 */
export type Cover = (part: string, node: ReactNode, layout?: CoverLayout) => ReactNode;

/** No cover: every part as it is (a tool embedded elsewhere, or a page that covers nothing). */
export const noCover: Cover = (_part, node) => node;
