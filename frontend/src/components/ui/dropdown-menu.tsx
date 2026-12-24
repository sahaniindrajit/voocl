import { cn } from "cn";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import type * as React from "react";

const DropdownMenu = MenuPrimitive.Root;
const DropdownMenuTrigger = MenuPrimitive.Trigger;

/** What floats over the page: menus and the lists of selects. */
export const floating =
  "z-50 overflow-hidden rounded-[13px] border border-outline bg-raised shadow-float data-[state=open]:animate-[reveal_120ms_ease-out_both]";

function DropdownMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        data-slot="dropdown-menu-content"
        align="end"
        sideOffset={4}
        className={cn(floating, "min-w-46 p-1", className)}
        {...props}
      />
    </MenuPrimitive.Portal>
  );
}

type ItemProps = React.ComponentProps<typeof MenuPrimitive.Item> & {
  /** Deletes or removes something: red while highlighted. */
  destructive?: boolean;
};

function DropdownMenuItem({ className, destructive = false, ...props }: ItemProps) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-md outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-ink/[0.06] [&_svg]:size-[17px] [&_svg]:shrink-0 [&_svg]:text-pencil",
        destructive &&
          "text-live data-[highlighted]:bg-live/10 [&_svg]:text-live",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuLabel({
  className,
  ...props
}: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return (
    <MenuPrimitive.Label
      className={cn("px-2.5 pt-1.5 pb-1 text-xs font-medium text-pencil", className)}
      {...props}
    />
  );
}

function DropdownMenuSeparator() {
  return <MenuPrimitive.Separator className="mx-1 my-1 h-px bg-rule" />;
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
