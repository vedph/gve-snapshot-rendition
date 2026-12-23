import { describe, expect, it } from "vitest";

import {
  getGroupEndIndex,
  getNextTimeMode,
  getSlideshowEndIndex,
  isInstantTimeMode,
  isRenditionTimeMode,
  RENDITION_TIME_MODES,
} from "./time-mode";

const steps = (...groups: (string | undefined)[]) =>
  groups.map((groupId) => ({ operation: { groupId } }));

describe("time mode", () => {
  it("should cycle normal, compressed, zero", () => {
    expect(RENDITION_TIME_MODES).toEqual(["normal", "compressed", "zero"]);
    expect(getNextTimeMode("normal")).toBe("compressed");
    expect(getNextTimeMode("compressed")).toBe("zero");
    expect(getNextTimeMode("zero")).toBe("normal");
  });

  it("should recognize time modes", () => {
    expect(isRenditionTimeMode("zero")).toBe(true);
    expect(isRenditionTimeMode("fast")).toBe(false);
    expect(isRenditionTimeMode(undefined)).toBe(false);
  });

  it("should skip animations in compressed and zero modes", () => {
    expect(isInstantTimeMode("normal")).toBe(false);
    expect(isInstantTimeMode("compressed")).toBe(true);
    expect(isInstantTimeMode("zero")).toBe(true);
  });

  describe("getGroupEndIndex", () => {
    // versions: 1=a, 2=a, 3=-, 4=b, 5=b, 6=b
    const s = steps("a", "a", undefined, "b", "b", "b");

    it("should go to the last version of the group", () => {
      expect(getGroupEndIndex(s, 1)).toBe(2);
      expect(getGroupEndIndex(s, 4)).toBe(6);
      expect(getGroupEndIndex(s, 5)).toBe(6);
    });

    it("should stay on a version without group, or the last one", () => {
      expect(getGroupEndIndex(s, 3)).toBe(3);
      expect(getGroupEndIndex(s, 6)).toBe(6);
    });

    it("should stay on the base text, or out of range", () => {
      expect(getGroupEndIndex(s, 0)).toBe(0);
      expect(getGroupEndIndex(s, 9)).toBe(9);
      expect(getGroupEndIndex([], 1)).toBe(1);
    });

    it("should not join adjacent different groups", () => {
      expect(getGroupEndIndex(steps("a", "b", "b"), 1)).toBe(1);
    });
  });

  it("should get the end of a slideshow", () => {
    expect(getSlideshowEndIndex(5, false)).toBe(5);
    expect(getSlideshowEndIndex(5, true)).toBe(0);
    expect(getSlideshowEndIndex(0, false)).toBe(0);
  });
});
