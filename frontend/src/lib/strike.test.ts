import { describe, expect, it } from "vitest";
import { strikeOut } from "./strike";

const marked = (raw: string, text: string) =>
  strikeOut(raw, text)
    .map(({ word, out }) => (out ? `[${word}]` : word))
    .join(" ");

describe("strikeOut", () => {
  it.each([
    [
      "um can we move the call to tuesday no wait thursday",
      "Can we move the call to Thursday?",
      "[um] can we move the call to [tuesday] [no] [wait] thursday",
    ],
    ["thanks that works", "Thanks, that works.", "thanks that works"],
    ["so uh hi", "Hi", "[so] [uh] hi"],
    ["", "Hello", ""],
    ["hello there", "", "[hello] [there]"],
    ["the the cat", "The cat", "[the] the cat"],
  ])("%s → %s", (raw, text, want) => {
    expect(marked(raw, text)).toBe(want);
  });

  it("leaves long texts unmarked", () => {
    const raw = Array.from({ length: 300 }, () => "word").join(" ");
    expect(strikeOut(raw, "other").every(({ out }) => !out)).toBe(true);
  });
});
