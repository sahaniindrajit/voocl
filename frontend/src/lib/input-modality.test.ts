import { describe, expect, it } from "vitest";
import { trackInputModality } from "./input-modality";

describe("trackInputModality", () => {
  it.each([
    ["pointerdown", "pointer"],
    ["keydown", "keyboard"],
  ])("%s marks the page as %s", (event, want) => {
    const root = document.createElement("div");
    const stop = trackInputModality(root);
    window.dispatchEvent(new Event(event));
    expect(root.dataset.input).toBe(want);
    stop();
    delete root.dataset.input;
    window.dispatchEvent(new Event(event));
    expect(root.dataset.input).toBeUndefined();
  });
});
