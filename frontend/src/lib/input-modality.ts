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
  // Until a key is pressed, focus a page moves by itself shows no ring.
  root.dataset.input ??= "pointer";
  window.addEventListener("pointerdown", pointer, true);
  window.addEventListener("keydown", keyboard, true);
  return () => {
    window.removeEventListener("pointerdown", pointer, true);
    window.removeEventListener("keydown", keyboard, true);
  };
}
