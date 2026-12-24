import { type ReactNode, useEffect, useRef, useState } from "react";

type PageProps = {
  title: ReactNode;
  /** One sentence under the title on what the page is for. */
  intro?: ReactNode;
  /** Controls next to the title, such as a button that adds. */
  tools?: ReactNode;
  /** Under the title and staying at the top with it while the page scrolls, such as tabs. */
  tabs?: ReactNode;
  /** Closer together in a window with little height, so more of the content shows. */
  dense?: boolean;
  children: ReactNode;
};

/**
 * Every page has the same column, so a title never moves between pages: as
 * wide as the window allows, up to 1080 px, and 1240 in a maximized window. What's in it goes by the column's
 * own width (it's a container), not the window's.
 */
const column = "mx-auto w-full max-w-[72.5rem] px-5 sm:px-10 min-[100rem]:max-w-[82.5rem]";

/** A page: its title, then its content. */
export function Page({ title, intro, tools, tabs, dense = false, children }: PageProps) {
  const [marker, scrolled] = useScrolled();
  return (
    <div className="relative pb-16">
      {tabs === undefined ? (
        <div className={`${column} pt-9 short:pt-7`}>
          <PageHeader
            title={title}
            intro={intro}
            tools={tools}
            className={dense ? "mb-6 short:mb-4" : undefined}
          />
        </div>
      ) : (
        <>
          {/* Out of the flow, so the header is as tall scrolled or not. */}
          <div ref={marker} aria-hidden="true" className="absolute inset-x-0 top-0 h-px" />
          <div
            data-sticky-header=""
            className={`sticky top-0 z-10 mb-8 border-b bg-page transition-colors ${scrolled ? "border-outline" : "border-rule"}`}
          >
            <div className={`${column} pt-9 short:pt-7`}>
              <PageHeader title={title} intro={intro} tools={tools} className="mb-3" />
              {tabs}
            </div>
          </div>
        </>
      )}
      <div className={column}>
        <div className="@container">{children}</div>
      </div>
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

/** The title of a page, 32 px, with its controls on the title's line and a sentence under it. */
export function PageHeader({
  title,
  intro,
  tools,
  className = "mb-6",
}: Omit<PageProps, "children" | "tabs" | "dense"> & { className?: string }) {
  return (
    <header className={className}>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="min-w-0 type-display text-xl">{title}</h1>
        {tools}
      </div>
      {intro !== undefined && <p className="mt-1.5 max-w-[76ch] text-pencil">{intro}</p>}
    </header>
  );
}

type SectionHeaderProps = {
  title: ReactNode;
  hint?: ReactNode;
  tools?: ReactNode;
  className?: string;
};

/** The title of a group, 17 px, with its actions on the title's line and a description under it. */
export function SectionHeader({ title, hint, tools, className = "mb-3" }: SectionHeaderProps) {
  return (
    <div className={className}>
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-heading font-semibold tracking-[-0.012em]">{title}</h2>
        {tools}
      </div>
      {hint !== undefined && <div className="max-w-[60ch] text-md text-pencil">{hint}</div>}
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
  /** Leaves out the card, for content that brings its own. */
  bare?: boolean;
  /** Where there's room, the title and hint go left of the card instead of over it. */
  aside?: boolean;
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
  aside = false,
  children,
  className = "",
}: SectionProps) {
  const name = label ?? (typeof title === "string" ? title : undefined);
  const titled = title !== undefined || tools !== undefined;
  return (
    <section
      aria-label={name}
      className={`mb-9 ${aside && titled ? "@4xl:grid @4xl:grid-cols-[12.5rem_minmax(0,1fr)] @4xl:gap-x-10" : ""} ${className}`}
    >
      {titled && (
        <SectionHeader
          title={title}
          hint={hint}
          tools={tools}
          className={`mb-3 ${aside ? "@4xl:mt-2.5 @4xl:mb-0" : ""}`}
        />
      )}
      {bare ? <div className="min-w-0">{children}</div> : <div className={card}>{children}</div>}
    </section>
  );
}

/** What holds a page's content: a white sheet on the page, in dark a step lighter than it. */
export const card = "min-w-0 rounded-lg border border-outline bg-paper shadow-card";

/** The title of a small card next to others: 15 px semibold ink. */
export const cardTitle = "text-base font-semibold";

/** The small label over a group or a figure, such as a day of the history: 13 px medium pencil. */
export const groupLabel = "text-sm font-medium text-pencil";

/** A card that's chosen: a tint of green and a 2 px green outline, which grows outward by 1 px. */
export const chosenCard = "-m-px border-2 border-leaf bg-tint shadow-none";

/** Rows inside a Section: dividers between them, round hover fills at the ends. */
export const rowStyle =
  "border-rule not-first:border-t first:rounded-t-[calc(var(--radius-lg)-1px)] last:rounded-b-[calc(var(--radius-lg)-1px)]";

/** A row of a Section. */
export function Row({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <div className={`${rowStyle} px-5 py-3.5 ${className}`}>{children}</div>;
}
