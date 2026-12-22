/**
 * The minimal shape of an element, as used by the keyboard shortcut checks.
 */
export interface ShortcutElementLike {
  tagName?: string;
  isContentEditable?: boolean;
}

/**
 * The minimal shape of a keyboard event, as used by the keyboard shortcut
 * checks.
 */
export interface ShortcutEventLike {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  defaultPrevented: boolean;
  target: unknown;
  composedPath(): unknown[];
}

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * True if the element accepts typing, so its keys must not be captured.
 */
export function isEditableElement(element: unknown): boolean {
  if (!element || typeof element !== "object") {
    return false;
  }
  const e = element as ShortcutElementLike;
  return (
    (!!e.tagName && EDITABLE_TAGS.has(e.tagName.toUpperCase())) ||
    !!e.isContentEditable
  );
}

/**
 * Check whether a keydown event, received by a listener on the document,
 * is meant for the rendition's keyboard shortcuts. This is the case only
 * when the key is pressed while the focus is inside the rendition, or
 * nowhere in particular (the document body, e.g. after clicking on the
 * rendition picture, which is not focusable). Keys pressed in other
 * components of the page (e.g. arrows in a text view or list) belong to
 * them, as well as keys in any editable field, also inside the rendition.
 * Events already handled (default prevented) and key combinations with
 * Alt, or with Ctrl/Cmd except Ctrl/Cmd+0 (reset zoom), are ignored too,
 * so that browser and application shortcuts keep working.
 * @param event The keyboard event.
 * @param host The rendition host element.
 * @param body The document body.
 * @param root The document root element.
 * @returns True if the event is for the rendition shortcuts.
 */
export function isRenditionShortcutEvent(
  event: ShortcutEventLike,
  host: unknown,
  body: unknown,
  root?: unknown
): boolean {
  if (event.defaultPrevented || event.altKey) {
    return false;
  }
  if ((event.ctrlKey || event.metaKey) && event.key !== "0") {
    return false;
  }
  // the event target is retargeted to the shadow host: the composed
  // path starts from the element really receiving the key
  const path = event.composedPath();
  const origin = path.length ? path[0] : event.target;
  if (isEditableElement(origin)) {
    return false;
  }
  if (path.includes(host)) {
    return true;
  }
  // focus nowhere in particular
  return (
    !event.target ||
    event.target === body ||
    (root !== undefined && event.target === root)
  );
}
