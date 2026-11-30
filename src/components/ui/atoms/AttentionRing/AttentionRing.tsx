import type { ReactNode } from "react";

/**
 * Draws the eye to one round button until it has been used: while `active` it wobbles now and then and sends out two
 * staggered rings (the `tour-wobble` / `tour-ring` keyframes in globals.css). With reduced motion it is a still outline
 * instead. Inactive, it is just the child. `wide` is for a pill with words on it: its rings grow a little past the
 * pill, where a round button's grow to more than twice its size.
 */
export function AttentionRing({ active, wide = false, children }: { active: boolean; wide?: boolean; children: ReactNode }) {
  if (!active) return <>{children}</>;
  const ring = `tour-ring ${wide ? "tour-ring-wide" : ""} pointer-events-none absolute inset-0 rounded-full border-2 border-sky-400`;
  return (
    <span className="tour-wobble relative inline-flex shrink-0 rounded-full">
      {children}
      <span aria-hidden className={ring} />
      <span aria-hidden className={ring} style={{ animationDelay: "1.2s" }} />
    </span>
  );
}
