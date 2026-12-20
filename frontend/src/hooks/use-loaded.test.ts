import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { useLoaded } from "./use-loaded";

it("shows the newest result, even if an older one arrives later", async () => {
  const slow = Promise.withResolvers<string>();
  const loads = { a: () => slow.promise, ab: () => Promise.resolve("results for ab") };
  const { result, rerender } = renderHook(({ load }) => useLoaded(load), {
    initialProps: { load: loads.a },
  });
  rerender({ load: loads.ab });
  await waitFor(() => {
    expect(result.current.data).toBe("results for ab");
  });
  await act(async () => {
    slow.resolve("results for a");
    await slow.promise;
  });
  expect(result.current.data).toBe("results for ab");
});

it("keeps the data if loading again fails, and recovers", async () => {
  let answer = () => Promise.resolve("first");
  const load = () => answer();
  const { result } = renderHook(() => useLoaded(load));
  await waitFor(() => {
    expect(result.current.data).toBe("first");
  });
  answer = () => Promise.reject(new Error("It's gone."));
  await act(() => result.current.reload());
  expect(result.current).toMatchObject({ data: "first", error: "It’s gone." });
  answer = () => Promise.resolve("second");
  await act(() => result.current.reload());
  expect(result.current).toMatchObject({ data: "second", error: undefined });
});
