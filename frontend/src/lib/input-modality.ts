/**
 * Marks the page with how it was last used, data-input="pointer" or
 * "keyboard", so focus rings that some controls show after a click as well,
 * such as tabs that move focus themselves, can be left out for the mouse.
 * Returns a function that stops it.
 */
export function trackInputModality(root: HTMLElement): () => void {
  const pointer = () => {
    root.dataset.input = "pointer";
  };
  const keyboard = () => {
    root.dataset.input = "keyboard";
  };
  window.addEventListener("pointerdown", pointer, true);
  window.addEventListener("keydown", keyboard, true);
  return () => {
    window.removeEventListener("pointerdown", pointer, true);
    window.removeEventListener("keydown", keyboard, true);
  };
}
