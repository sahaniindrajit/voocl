import { expect, it } from "vitest";
import { anyOf, keys } from "./shortcuts";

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
