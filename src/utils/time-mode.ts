/**
 * The time mode of the rendition, i.e. how navigating across versions
 * takes time:
 * - `normal`: each operation plays its animations (hints, added text,
 *   prolog panning, backward fade-out), and the slideshow and auto-forward
 *   wait for their interval between versions.
 * - `compressed`: animations are skipped, so that each version appears in
 *   its final state right away; the slideshow and auto-forward still wait
 *   for their interval between versions.
 * - `zero`: no time at all: animations are skipped, and every navigation
 *   goes straight to its final version, without intervals: the slideshow
 *   jumps to its last (or, reversed, first) version, auto-forward to the
 *   last version of the group, and the view is panned (prolog) only for
 *   the last operation rendered.
 */
export type RenditionTimeMode = "normal" | "compressed" | "zero";

/**
 * The time modes, in the order cycled by the toolbar button.
 */
export const RENDITION_TIME_MODES: readonly RenditionTimeMode[] = [
  "normal",
  "compressed",
  "zero",
];

/**
 * Get the time mode following the specified one, cycling.
 * @param mode The current mode.
 * @returns The next mode.
 */
export function getNextTimeMode(mode: RenditionTimeMode): RenditionTimeMode {
  const i = RENDITION_TIME_MODES.indexOf(mode);
  return RENDITION_TIME_MODES[(i + 1) % RENDITION_TIME_MODES.length];
}

/**
 * True if the value is a time mode.
 */
export function isRenditionTimeMode(
  value: unknown
): value is RenditionTimeMode {
  return RENDITION_TIME_MODES.includes(value as RenditionTimeMode);
}

/**
 * True if the time mode skips animations (any mode except `normal`).
 */
export function isInstantTimeMode(mode: RenditionTimeMode): boolean {
  return mode !== "normal";
}

/**
 * The minimal shape of a step, as used by the group functions.
 */
export interface GroupedStepLike {
  operation: { groupId?: string };
}

/**
 * Get the index of the last version of the group of operations including
 * the operation which output the specified version, i.e. the version where
 * auto-forward on group would stop after reaching that version: it goes on
 * while the next operation has the same group ID.
 * @param steps The steps of the chain (step N-1 outputs version N).
 * @param versionIndex The version index (0 = base text).
 * @returns The index of the last version of the group, or the specified
 * index when its operation has no group (or for the base text).
 */
export function getGroupEndIndex(
  steps: readonly GroupedStepLike[],
  versionIndex: number
): number {
  if (versionIndex < 1 || versionIndex > steps.length) {
    return versionIndex;
  }
  const groupId = steps[versionIndex - 1].operation.groupId;
  if (!groupId) {
    return versionIndex;
  }
  let i = versionIndex;
  while (i < steps.length && steps[i].operation.groupId === groupId) {
    i++;
  }
  return i;
}

/**
 * Get the version where a slideshow ends: the last version, or the base
 * text when reversed.
 * @param versionCount The count of versions after the base text (i.e. of
 * steps).
 * @param reverse True for a reversed slideshow.
 */
export function getSlideshowEndIndex(
  versionCount: number,
  reverse: boolean
): number {
  return reverse ? 0 : Math.max(0, versionCount);
}
