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
