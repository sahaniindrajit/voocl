import { CaretDownIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { Collapsible } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";

/**
 * What a disclosure's button looks like, and the menus that open the same
 * way: a 14 px label with a chevron after it, on the column's edge.
 */
export const disclosureTrigger =
  "group/disclosure inline-flex h-7 items-center gap-1.5 rounded-sm text-md font-medium text-pencil transition-colors hover:text-ink data-[state=open]:text-ink [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:transition-transform data-[state=open]:[&_svg]:rotate-180";

type DisclosureProps = {
  label: ReactNode;
  children: ReactNode;
  /** Opens by itself, unless it was opened or closed before. */
  suggested?: boolean;
  className?: string;
  contentClassName?: string;
};

/**
 * A label that shows more under it. Opened, the content scrolls fully into
 * view, with room to spare at the bottom.
 */
export function Disclosure({
  label,
  children,
  suggested = false,
  className,
  contentClassName,
}: DisclosureProps) {
  const [chosen, setChosen] = useState<boolean>();
  const content = useRef<HTMLDivElement>(null);
  return (
    <Collapsible.Root
      className={className}
      open={chosen ?? suggested}
      onOpenChange={(open) => {
        setChosen(open);
        if (!open) return;
        requestAnimationFrame(() => {
          content.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
      }}
    >
      <Collapsible.Trigger className={disclosureTrigger}>
        {label}
        <CaretDownIcon weight="bold" aria-hidden="true" />
      </Collapsible.Trigger>
      <Collapsible.Content ref={content} className={cn("mt-2 scroll-mb-6", contentClassName)}>
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
