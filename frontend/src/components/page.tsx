import { type ReactNode, useEffect, useRef, useState } from "react";

type PageProps = {
  title: ReactNode;
  /** One sentence under the title on what the page is for. */
  intro?: ReactNode;
  /** Controls next to the title, such as a search field. */
  tools?: ReactNode;
  /**
   * The title and its controls stay at the top while the page scrolls, on the
   * paper, with a 1 px rule and, once anything is under them, 24 px under it:
   * 12 px of the paper, then a 12 px fade. What's scrolled into view stops clear of both.
   */
  sticky?: boolean;
  children: ReactNode;
};

/** A page: its title, then its content in one column. */
export function Page({ title, intro, tools, sticky = false, children }: PageProps) {
  const [marker, scrolled] = useScrolled();
  if (sticky) {
    return (
      <div className="relative mx-auto max-w-[50rem] px-10 pb-14">
        {/* Out of the flow, so the header's padding is the same scrolled or not. */}
        <div ref={marker} aria-hidden="true" className="absolute inset-x-0 top-0 h-px" />
        <div
          // The same top padding as every other page, so the title never moves between pages
          // or as it scrolls; only the rule comes once something is under it, and what
          // scrolls under it is hidden for 12 px under the rule, then fades out over 12 px, so no
          // cut line of text shows under it.
          data-sticky-header=""
          className={`sticky top-0 z-10 -mx-10 mb-5 border-b bg-paper px-10 pt-9 pb-3 transition-colors ${scrolled ? "border-rule" : "border-transparent"}`}
        >
          <PageHeader title={title} intro={intro} tools={tools} className="mb-0" />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-full mt-px h-6 bg-[linear-gradient(to_bottom,var(--paper)_12px,color-mix(in_oklab,var(--paper)_90%,transparent)_18px,transparent)] transition-opacity ${scrolled ? "opacity-100" : "opacity-0"}`}
          />
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-[50rem] px-10 pt-9 pb-14">
      <PageHeader title={title} intro={intro} tools={tools} />
      {children}
    </div>
  );
}

/**
 * A marker for the top of a scrolling page, and whether it has scrolled out
 * of view: then something is under a sticky header.
 */
function useScrolled() {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry !== undefined) setScrolled(!entry.isIntersecting);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, scrolled] as const;
}

/**
 * The title of a page, 28 px, with its controls centered on the title's line
 * and an optional sentence under both. The line is 36 px tall on every page,
 * as tall as the tallest control (a segmented control), so every title sits
 * at the same height whether or not it has controls.
 */
export function PageHeader({
  title,
  intro,
  tools,
  className = "mb-8",
}: Omit<PageProps, "children" | "sticky"> & { className?: string }) {
  return (
    <header className={className}>
      <div className="flex h-9 items-center justify-between gap-6">
        <h1 className="min-w-0 text-xl type-display">{title}</h1>
        {tools}
      </div>
      {intro !== undefined && <p className="mt-1 max-w-[68ch] text-pretty text-pencil">{intro}</p>}
    </header>
  );
}

type SectionHeaderProps = {
  title: ReactNode;
  hint?: ReactNode;
  tools?: ReactNode;
  className?: string;
};

/**
 * The title of a group, 17 px, with its actions centered on the title's line
 * and an optional description under both.
 */
export function SectionHeader({ title, hint, tools, className = "" }: SectionHeaderProps) {
  return (
    <div className={`mb-2 ${className}`}>
      {/* As tall as the title, or as its controls when it has some. */}
      <div
        className={`flex items-center justify-between gap-4 ${tools === undefined || tools === false ? "min-h-6" : "min-h-8"}`}
      >
        <h2 className="text-heading font-semibold tracking-[-0.01em]">{title}</h2>
        {tools}
      </div>
      {hint !== undefined && (
        <div className="max-w-[60ch] text-md text-pretty text-pencil">{hint}</div>
      )}
    </div>
  );
}

type SectionProps = {
  title?: ReactNode;
  /** Says what the section is about, under its title. */
  hint?: ReactNode;
  /** Controls on the right of the title, such as a menu. */
  tools?: ReactNode;
  /** The name for screen readers, if the title isn't plain text. */
  label?: string;
  /** Leaves out the outline, for content that brings its own, such as cards. */
  bare?: boolean;
  children: ReactNode;
  className?: string;
};

/** A titled group of rows on a page. */
export function Section({
  title,
  hint,
  tools,
  label,
  bare = false,
  children,
  className = "",
}: SectionProps) {
  const name = label ?? (typeof title === "string" ? title : undefined);
  return (
    <section aria-label={name} className={`mb-10 ${className}`}>
      {(title !== undefined || tools !== undefined) && (
        <SectionHeader title={title} hint={hint} tools={tools} />
      )}
      {bare ? (
        children
      ) : (
        <div className="rounded-lg border border-outline bg-paper shadow-card">{children}</div>
      )}
    </section>
  );
}

/**
 * The small label over a group that isn't a section, such as "This week" over
 * the figures, "Try saying" or a day of the history: 13 px medium pencil.
 */
export const groupLabel = "text-sm font-medium text-pencil";

/** A card that's chosen: a 1.5 px blue outline and a 5% tint of blue, in both themes. */
export const chosenCard =
  "border-leaf bg-[color-mix(in_oklab,var(--leaf)_5%,var(--paper))] shadow-[0_0_0_0.5px_var(--leaf)]";

/** Rows inside a Section: dividers between them, round hover fills at the ends. */
export const rowStyle =
  "border-rule not-first:border-t first:rounded-t-[11px] last:rounded-b-[11px]";

type RowProps = {
  /** What the row is about, on its left. */
  margin?: ReactNode;
  children?: ReactNode;
  className?: string;
};

/** A row of a Section: a name on the left and its content next to it. */
export function Row({ margin, children, className = "" }: RowProps) {
  if (margin === undefined) {
    return <div className={`${rowStyle} px-5 py-3 ${className}`}>{children}</div>;
  }
  return (
    <div
      className={`${rowStyle} grid grid-cols-[12rem_minmax(0,1fr)] gap-x-6 px-5 py-3 ${className}`}
    >
      <div className="min-w-0">{margin}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
