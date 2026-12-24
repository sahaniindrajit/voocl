import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  text: string;
  /** What it would look like, or ways to start. */
  children: ReactNode;
};

/** A list with nothing in it yet: what it's for, and under it an example or ways to start. */
export function EmptyState({ title, text, children }: EmptyStateProps) {
  return (
    <div className="border-t border-rule pt-8 pb-4">
      <h2 className="text-lg type-title">{title}</h2>
      <p className="mt-1 mb-6 max-w-[56ch] text-pencil">{text}</p>
      {children}
    </div>
  );
}
