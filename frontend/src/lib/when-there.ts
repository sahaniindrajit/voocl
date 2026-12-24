/** How many frames something gets to show up before looking for it ends. */
const patience = 60;

/** Calls look once a frame until it says it found what it's looking for. */
export function whenThere(look: () => boolean): void {
  let left = patience;
  const again = () => {
    left--;
    if (!look() && left > 0) requestAnimationFrame(again);
  };
  requestAnimationFrame(again);
}
