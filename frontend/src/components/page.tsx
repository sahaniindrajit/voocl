import type { ReactNode } from "react";

type PageProps = {
  title: ReactNode;
  /** One sentence under the title on what the page is for. */
  intro?: ReactNode;
  /** Controls next to the title, such as a search field. */
  tools?: ReactNode;
  children: ReactNode;
};

/** A page: its title, then its content in one column. */
export function Page({ title, intro, tools, children }: PageProps) {
  return (
    <div className="mx-auto max-w-[50rem] px-10 pt-9 pb-14">
      <PageHeader title={title} intro={intro} tools={tools} />
      {children}
    </div>
  );
}

/**
 * The title of a page, 28 px, with its controls centered on the title's line
 * and an optional sentence under both.
 */
export function PageHeader({ title, intro, tools }: Omit<PageProps, "children">) {
  return (
    <header className="mb-8">
      <div className="flex min-h-[2.125rem] items-center justify-between gap-6">
        <h1 className="min-w-0 text-xl type-display">{title}</h1>
        {tools}
      </div>
      {intro !== undefined && <p className="mt-1 max-w-[68ch] text-pencil">{intro}</p>}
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
    <div className={`mb-3 ${className}`}>
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h2 className="text-heading font-semibold tracking-[-0.01em]">{title}</h2>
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
        <div className="rounded-lg border border-rule bg-paper shadow-card">{children}</div>
      )}
    </section>
  );
}

/**
 * The small label over a group that isn't a section, such as "This week" over
 * the figures, "Try saying" or a day of the history: 13 px medium pencil.
 */
export const groupLabel = "text-sm font-medium text-pencil";

/** A card that's chosen: a 1.5 px blue outline and a 6% tint of blue, 8% in dark. */
export const chosenCard =
  "border-leaf bg-[color-mix(in_oklab,var(--leaf)_6%,var(--paper))] shadow-[0_0_0_0.5px_var(--leaf)] dark:bg-[color-mix(in_oklab,var(--leaf)_8%,var(--paper))]";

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
    return <div className={`${rowStyle} px-5 py-3.5 ${className}`}>{children}</div>;
  }
  return (
    <div
      className={`${rowStyle} grid grid-cols-[12rem_minmax(0,1fr)] gap-x-6 px-5 py-3.5 ${className}`}
    >
      <div className="min-w-0">{margin}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
