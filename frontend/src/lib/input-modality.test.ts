import { describe, expect, it } from "vitest";
import { trackInputModality } from "./input-modality";

describe("trackInputModality", () => {
  it.each([
    ["pointerdown", "pointer"],
    ["keydown", "keyboard"],
  ])("%s marks the page as %s", (event, want) => {
    const root = document.createElement("div");
    const stop = trackInputModality(root);
    expect(root.dataset.input).toBe("pointer");
    window.dispatchEvent(new Event(event));
    expect(root.dataset.input).toBe(want);
    stop();
    root.dataset.input = "other";
    window.dispatchEvent(new Event(event));
    expect(root.dataset.input).toBe("other");
  });
});
