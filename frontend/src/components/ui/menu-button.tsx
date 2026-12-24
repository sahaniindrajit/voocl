import { DotsThreeIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";

type MoreMenuProps = {
  label: string;
  children: ReactNode;
  /** For the button, such as a smaller size inside a field. */
  className?: string;
};

/** A "…" button that opens a menu of less common actions for a row. */
export function MoreMenu({ label, children, className }: MoreMenuProps) {
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="More">
        <DropdownMenuTrigger asChild>
          <Button variant="icon" aria-label={label} className={cn(className)}>
            <DotsThreeIcon weight="bold" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent>{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
