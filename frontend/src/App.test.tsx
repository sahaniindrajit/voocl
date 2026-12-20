import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Mode } from "@bindings/internal/settings";
import App from "./App";
import { createFakeApp } from "./test/fake-app";

const app = await vi.hoisted(async () => {
  const { createFakeApp } = await import("./test/fake-app");
  return createFakeApp();
});
vi.mock("@wailsio/runtime", () => app.runtime);
vi.mock("@bindings/services", () => app.services);

async function open(page: string) {
  window.location.hash = page;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
  return userEvent.setup();
}

beforeAll(() => {
  // Radix uses these; jsdom doesn't have them.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.hasPointerCapture = () => false;
});

beforeEach(() => {
  Object.assign(app.data, createFakeApp().data);
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("settings", () => {
  it("goes back to the old value if saving fails", async () => {
    const user = await open("/settings");
    app.services.Settings.Update.mockRejectedValueOnce(new Error("Disk full."));
    const sounds = screen.getByRole("switch", { name: "Sounds" });
    await user.click(sounds);
    expect(await screen.findByText("Disk full.")).toBeTruthy();
    await waitFor(() => {
      expect(sounds.getAttribute("aria-checked")).toBe("true");
    });
  });

  it("switches the mode and shows what it needs", async () => {
    const user = await open("/settings");
    await user.click(screen.getByRole("radio", { name: /^Claude/ }));
    expect(await screen.findByLabelText("Anthropic key")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Download" })).toBeTruthy();
    expect(app.data.state.settings.mode).toBe(Mode.ModeClaude);
  });

  it("shows why a key wasn't saved", async () => {
    app.data.state.hasOpenaiKey = false;
    const user = await open("/settings");
    app.services.Settings.SaveKey.mockRejectedValueOnce(new Error("Couldn't reach OpenAI."));
    await user.type(screen.getByLabelText("OpenAI key", { selector: "input" }), "sk-test");
    await user.click(screen.getByRole("button", { name: "Save key" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn’t reach OpenAI.");
  });

  it("saves a pressed shortcut and warns if another app uses it", async () => {
    const user = await open("/settings");
    app.services.Settings.CaptureShortcut.mockReturnValueOnce(
      Promise.resolve({ shortcut: "Ctrl+Shift+D", usedFor: "Visual Studio Code" }),
    );
    await user.click(screen.getByRole("button", { name: "Change the shortcut for push-to-talk" }));
    expect(await screen.findByText(/^Saved\. Visual Studio Code also uses/)).toBeTruthy();
    expect(app.data.state.settings.shortcuts.pushToTalk).toBe("Ctrl+Shift+D");
  });
});
