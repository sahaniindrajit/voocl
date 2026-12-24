/**
 * The Voocl logo: a quotation mark and a slanted text cursor that together
 * make a V, for what you said and where you type. These are the designer's
 * shapes, unchanged; scripts/icons/logo.go holds the same SVG files and draws
 * the app and tray icons from them. docs/DESIGN.md has the colors and where
 * each version goes.
 */

const quote =
  "M54.5 29A16.5 16.5 0 1 1 87.5 29C87.5 44 78.5 59.5 59.4 83.2A4.8 4.8 0 0 1 51.1 78.6C57.6 67.5 63.4 57 65 45.4A16.5 16.5 0 0 1 54.5 29Z";
const cursor = "M80 19.5L58.5 78";

/** The quote and the cursor, placed by transform and colored by classes. */
function Shapes({
  transform,
  quoteClass,
  cursorClass,
}: {
  transform: string;
  quoteClass: string;
  cursorClass: string;
}) {
  return (
    <g transform={transform}>
      <path transform="matrix(-1 0 0 1 96 0)" d={quote} className={quoteClass} />
      <path d={cursor} fill="none" strokeWidth="13" strokeLinecap="round" className={cursorClass} />
    </g>
  );
}

/**
 * The mark without a tile, in the colors for the page's background, its view
 * box tight around the shapes (78 by 72.56 units), so a 20 px mark is 20 px of
 * shapes, as in the sidebar's lockup.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 78 72.56" aria-hidden="true" className={className}>
      <Shapes
        transform="translate(-8.5 -12.5)"
        quoteClass="fill-[#0E5A46] dark:fill-white"
        cursorClass="stroke-[#23A873] dark:stroke-[#86E3B4]"
      />
    </svg>
  );
}

/** The tray icon: the shapes alone in the text's color, as the taskbar shows them. */
export function TrayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden="true" className={className}>
      <Shapes
        transform="translate(39.138 36.706) scale(1.8708)"
        quoteClass="fill-current"
        cursorClass="stroke-current"
      />
    </svg>
  );
}

/** The app icon: a white quote and a light green cursor on a green tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 256 256" aria-hidden="true" className={`shrink-0 ${className ?? ""}`}>
      <rect width="256" height="256" rx="58.9" fill="#0E5A46" />
      <Shapes
        transform="translate(39.138 36.706) scale(1.8708)"
        quoteClass="fill-white"
        cursorClass="stroke-[#86E3B4]"
      />
    </svg>
  );
}

/** The letters of the name, drawn rather than set in a font. */
function Letters({ transform }: { transform?: string }) {
  return (
    <g
      transform={transform}
      fill="none"
      strokeWidth="13"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-[#15161A] dark:stroke-white"
    >
      <path d="M6.5 26L26.3 70L46.1 26" />
      <circle cx="87.1" cy="48" r="22" />
      <circle cx="153.1" cy="48" r="22" />
      <path d="M234.656 32.444A22 22 0 1 0 234.656 63.556" />
      <path d="M255.656 8V70" />
    </g>
  );
}

/*
 * The lockup has one rule. The mark (72.56 units tall, from y 12.5 of its
 * drawing) is centered on the name's x-height (57 units, centered on y 48 of
 * its drawing), the x-height is 1 / 1.574 of the mark's height, and the gap
 * between them is 0.35 of the mark's height. In the view box below, the mark
 * spans 0 to 72.56; the name is scaled by 0.8088 and starts at 78 + 25.4.
 */
const lockup = { box: "0 -1.33 315.43 73.89", markShare: 72.56 / 73.89 };

/**
 * The mark and the name, as they appear in the sidebar (the mark 20 px tall,
 * its left edge on the column of the navigation's icons) and the welcome
 * (the mark 36 px tall).
 */
export function Wordmark({ size = "sm" }: { size?: "sm" | "lg" }) {
  const mark = size === "lg" ? 36 : 20;
  return (
    <svg
      viewBox={lockup.box}
      role="img"
      aria-label="Voocl"
      className="inline-block w-auto shrink-0"
      style={{ height: `${String(mark / lockup.markShare)}px` }}
    >
      <Shapes
        transform="translate(-8.5 -12.5)"
        quoteClass="fill-[#0E5A46] dark:fill-white"
        cursorClass="stroke-[#23A873] dark:stroke-[#86E3B4]"
      />
      <Letters transform="translate(103.4 -2.54) scale(0.8088)" />
    </svg>
  );
}

/** The name on its own, drawn the same as in the wordmark. */
export function Name({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 1.5 262.156 75" role="img" aria-label="Voocl" className={className}>
      <Letters />
    </svg>
  );
}
