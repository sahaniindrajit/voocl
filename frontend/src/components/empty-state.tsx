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

/** A list with nothing in it yet: what it's for on the left, an example or ways to start next to it, on the stage's dark. */
export function EmptyState({ icon: Icon, title, text, children }: EmptyStateProps) {
  return (
    <div className={`${card} grid items-stretch overflow-hidden @xl:grid-cols-2`}>
      <div className="grid content-center px-8 py-10 @xl:min-h-72">
        <Icon className="size-9 text-ink" weight="duotone" aria-hidden="true" />
        <h2 className="mt-4 text-figure leading-8 type-display">{title}</h2>
        <p className="mt-2 max-w-[38ch] text-pencil">{text}</p>
      </div>
      <div className="grid bg-stage">
        <div
          data-theme="dark"
          data-stage=""
          className="grid content-center rounded-none px-8 py-10 text-ink"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
