import { describe, it, expect } from "vitest";
import {
  isEditableElement,
  isRenditionShortcutEvent,
  ShortcutEventLike,
} from "./keyboard-utils";

const body = { tagName: "BODY" };
const root = { tagName: "HTML" };
const host = { tagName: "GVE-SNAPSHOT-RENDITION" };
const button = { tagName: "BUTTON" };
const listbox = { tagName: "DIV" };
const input = { tagName: "INPUT" };

function key(
  k: string,
  target: unknown,
  path: unknown[] = target ? [target] : [],
  options: Partial<ShortcutEventLike> = {}
): ShortcutEventLike {
  return {
    key: k,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    defaultPrevented: false,
    target,
    composedPath: () => path,
    ...options,
  };
}

describe("isEditableElement", () => {
  it("should detect editable elements", () => {
    expect(isEditableElement({ tagName: "INPUT" })).toBe(true);
    expect(isEditableElement({ tagName: "textarea" })).toBe(true);
    expect(isEditableElement({ tagName: "SELECT" })).toBe(true);
    expect(isEditableElement({ tagName: "DIV", isContentEditable: true })).toBe(
      true
    );
  });

  it("should not detect other elements", () => {
    expect(isEditableElement({ tagName: "DIV" })).toBe(false);
    expect(isEditableElement(button)).toBe(false);
    expect(isEditableElement(null)).toBe(false);
  });
});

describe("isRenditionShortcutEvent", () => {
  it("should accept keys with the focus nowhere in particular", () => {
    expect(
      isRenditionShortcutEvent(key("ArrowRight", body, [body, root]), host, body, root)
    ).toBe(true);
    expect(
      isRenditionShortcutEvent(key("Home", root, [root]), host, body, root)
    ).toBe(true);
  });

  it("should accept keys with the focus inside the rendition", () => {
    // a toolbar button in the shadow DOM: the target is retargeted to host
    const e = key("ArrowLeft", host, [button, host, body, root]);
    expect(isRenditionShortcutEvent(e, host, body, root)).toBe(true);
  });

  it("should ignore keys with the focus in another component", () => {
    const e = key("ArrowRight", listbox, [listbox, body, root]);
    expect(isRenditionShortcutEvent(e, host, body, root)).toBe(false);
    const d = key("3", listbox, [listbox, body, root]);
    expect(isRenditionShortcutEvent(d, host, body, root)).toBe(false);
  });

  it("should ignore keys in editable fields, also inside the rendition", () => {
    expect(
      isRenditionShortcutEvent(key("1", input, [input, body]), host, body, root)
    ).toBe(false);
    const e = key("ArrowLeft", host, [input, host, body, root]);
    expect(isRenditionShortcutEvent(e, host, body, root)).toBe(false);
  });

  it("should ignore events already handled", () => {
    const e = key("ArrowRight", body, [body], { defaultPrevented: true });
    expect(isRenditionShortcutEvent(e, host, body, root)).toBe(false);
  });

  it("should ignore Alt and Ctrl combinations except Ctrl+0", () => {
    expect(
      isRenditionShortcutEvent(
        key("ArrowLeft", body, [body], { altKey: true }),
        host,
        body,
        root
      )
    ).toBe(false);
    expect(
      isRenditionShortcutEvent(
        key("Home", body, [body], { ctrlKey: true }),
        host,
        body,
        root
      )
    ).toBe(false);
    expect(
      isRenditionShortcutEvent(
        key("-", body, [body], { metaKey: true }),
        host,
        body,
        root
      )
    ).toBe(false);
    expect(
      isRenditionShortcutEvent(
        key("0", body, [body], { ctrlKey: true }),
        host,
        body,
        root
      )
    ).toBe(true);
  });
});
