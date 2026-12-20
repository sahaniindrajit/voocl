import type { ReactNode } from "react";

type PageProps = {
  title: string;
  /** Controls next to the title, such as a search field. */
  tools?: ReactNode;
  children: ReactNode;
};

/**
 * A page like a ruled pad: one line runs from top to bottom. Left of it, in
 * the margin, is what something is or when it was said. Right of it is the
 * content.
 */
export function Page({ title, tools, children }: PageProps) {
  return (
    <div className="relative min-h-full pt-5 pb-16 before:absolute before:inset-y-0 before:left-(--margin) before:w-px before:bg-rule">
      <Row>
        <div className="mb-6 flex h-8 items-center justify-between gap-6">
          <h1 className="text-xl font-semibold">{title}</h1>
          {tools}
        </div>
      </Row>
      {children}
    </div>
  );
}

type RowProps = {
  /** What goes left of the line. */
  margin?: ReactNode;
  children?: ReactNode;
  className?: string;
};

/** A part of a Page, with content on both sides of the line. */
export function Row({ margin, children, className = "" }: RowProps) {
  return (
    <div className={`grid grid-cols-[var(--margin)_minmax(0,1fr)] ${className}`}>
      <div className="min-w-0 pr-5 text-right">{margin}</div>
      <div className="max-w-[40rem] min-w-0 pr-8 pl-6">{children}</div>
    </div>
  );
}
