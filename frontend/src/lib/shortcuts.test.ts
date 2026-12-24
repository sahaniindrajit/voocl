import { expect, it } from "vitest";
import { anyOf, keys, nextStep } from "./shortcuts";

const plain = (text: string) => text.replaceAll("\u00a0", " ");

it("names shortcuts", () => {
  expect(plain(keys("Ctrl+Alt+Space"))).toBe("Ctrl + Alt + Space");
  expect(plain(keys("Ctrl+Mouse4"))).toBe("Ctrl + mouse button 4");
  expect(keys("Ctrl+Mouse4")).not.toContain(" ");
  expect(plain(anyOf(["Ctrl+Alt", "F9"]))).toBe("Ctrl + Alt or F9");
  expect(anyOf(null)).toBe("");
});

it("names keys as Macs do", () => {
  expect(plain(keys("Ctrl+Alt+Space", true))).toBe("Control + Option + Space");
  expect(plain(keys("Ctrl+Win+F9", true))).toBe("Control + Command + F9");
  expect(plain(anyOf(["Alt+Shift+Z", "Mouse5"], true))).toBe(
    "Option + Shift + Z or mouse button 5",
  );
});

it.each([
  { held: [], want: "Hold them together, then let go." },
  { held: ["Ctrl"], want: "Now add Alt." },
  { held: ["Alt"], want: "Now add Ctrl." },
  { held: ["Ctrl", "Alt"], want: "Keep holding…" },
  { held: ["Shift"], want: "Now add Ctrl and Alt." },
])("says what to do with $held held", ({ held, want }) => {
  expect(nextStep(keys("Ctrl+Alt", false), held)).toBe(want);
});

it("says to let go once every key has been held a moment", () => {
  expect(nextStep(keys("Ctrl+Alt", false), ["Ctrl", "Alt"], true)).toBe("Now let go.");
  expect(nextStep(keys("Ctrl+Alt", false), ["Ctrl"], true)).toBe("Now add Alt.");
});
