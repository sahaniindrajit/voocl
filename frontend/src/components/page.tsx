import type { ReactNode } from "react";

type PageProps = {
  title: string;
  /** One sentence under the title on what the page is for. */
  intro?: ReactNode;
  /** Controls next to the title, such as a search field. */
  tools?: ReactNode;
  children: ReactNode;
};

/** A page: its title, then its content in one column. */
export function Page({ title, intro, tools, children }: PageProps) {
  return (
    <div className="mx-auto max-w-[50rem] px-10 pt-8 pb-14">
      <header className="mb-7 flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {intro !== undefined && <p className="mt-1.5 max-w-[34rem] text-pencil">{intro}</p>}
        </div>
        {tools}
      </header>
      {children}
    </div>
  );
}

type SectionProps = {
  title?: string;
  /** Says what the section is about, under its title. */
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** A titled group of rows on a page. */
export function Section({ title, hint, children, className = "" }: SectionProps) {
  return (
    <section aria-label={title} className={`mb-8 ${className}`}>
      {title !== undefined && <h2 className="mb-1 px-1 font-semibold">{title}</h2>}
      {hint !== undefined && <p className="mb-2.5 px-1 text-sm text-pencil">{hint}</p>}
      <div
        className={`overflow-hidden rounded-xl border border-rule bg-paper ${title !== undefined && hint === undefined ? "mt-2.5" : ""}`}
      >
        {children}
      </div>
    </section>
  );
}

type RowProps = {
  /** What the row is about, on its left. */
  margin?: ReactNode;
  children?: ReactNode;
  className?: string;
};

/** A row of a Section: a name on the left and its content next to it. */
export function Row({ margin, children, className = "" }: RowProps) {
  if (margin === undefined) {
    return (
      <div className={`border-rule px-5 py-3.5 not-first:border-t ${className}`}>{children}</div>
    );
  }
  return (
    <div
      className={`grid grid-cols-[12rem_minmax(0,1fr)] gap-x-6 border-rule px-5 py-3.5 not-first:border-t ${className}`}
    >
      <div className="min-w-0">{margin}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
