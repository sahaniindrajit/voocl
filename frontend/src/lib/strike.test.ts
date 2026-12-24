import { describe, expect, it } from "vitest";
import { type StruckWord, strikeOut, withCuts, wordsCut } from "./strike";

const show = (words: StruckWord[]) =>
  words.map(({ word, out }) => (out ? `[${word}]` : word)).join(" ");
const marked = (raw: string, text: string) => show(strikeOut(raw, text));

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
    ["I'll tell them", "I’ll tell them.", "I'll tell them"], // only its apostrophe is other
    ["add a table driven test", "Add a table-driven test.", "add a table driven test"],
    ["um the log in page", "The login page", "[um] the log in page"],
    ["the setup guide", "The set-up guide", "the setup guide"],
  ])("%s → %s", (raw, text, want) => {
    expect(marked(raw, text)).toBe(want);
  });

  it("leaves long texts unmarked", () => {
    const raw = Array.from({ length: 300 }, () => "word").join(" ");
    expect(strikeOut(raw, "other").every(({ out }) => !out)).toBe(true);
  });
});

describe("wordsCut", () => {
  it.each([
    ["um can we uh meet", "Can we meet?", 2],
    ["thanks that works", "Thanks, that works.", 0],
    ["wait - now", "Wait, now", 0],
    ["a low level keyboard hook", "A low-level keyboard hook.", 0],
    ["when the the taskbar auto hides", "When the taskbar auto-hides", 1],
    ["set up the backend", "Set up the back end", 0],
    ["", "", 0],
  ])("%s → %s: %i", (raw, text, want) => {
    expect(wordsCut(raw, text)).toBe(want);
  });
});

describe("withCuts", () => {
  it.each([
    ["um can we uh meet on friday", "Can we meet on Friday?", "[um] Can we [uh] meet on Friday?"],
    [
      "send it tuesday no wait thursday please",
      "Send it Thursday, please.",
      "Send it [tuesday] [no] [wait] Thursday, please.",
    ],
    ["um add a table driven test", "Add a table-driven test.", "[um] Add a table-driven test."],
    ["thanks that works", "Thanks, that works.", undefined],
    ["um so uh hi", "Hi", undefined], // more cut than kept
    ["um one two three", "One\nTwo\nThree", undefined], // has lines of its own
    ["um good morning everyone", "Guten Morgen zusammen", undefined], // translated
  ])("%s → %s", (raw, text, want) => {
    const words = withCuts(raw, text);
    expect(words && show(words)).toBe(want);
  });
});
