import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { card } from "@/components/page";

type EmptyStateProps = {
  icon: Icon;
  title: string;
  text: string;
  /** What it would look like, or ways to start. */
  children: ReactNode;
};

/** A list with nothing in it yet: what it's for on the left, an example or ways to start next to it. */
export function EmptyState({ icon: Icon, title, text, children }: EmptyStateProps) {
  return (
    <div className={`${card} grid grid-cols-2 items-stretch overflow-hidden`}>
      <div className="px-8 py-10">
        <Icon className="size-9 text-leaf" weight="duotone" aria-hidden="true" />
        <h2 className="mt-4 type-display text-figure leading-8">{title}</h2>
        <p className="mt-2 max-w-[38ch] text-pencil">{text}</p>
      </div>
      <div className="grid content-center border-l border-tint-line bg-tint px-8 py-10">
        {children}
      </div>
    </div>
  );
}
