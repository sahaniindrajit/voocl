import { cn } from "cn";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import type * as React from "react";

const DropdownMenu = MenuPrimitive.Root;
const DropdownMenuTrigger = MenuPrimitive.Trigger;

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
        className={cn(
          "z-50 min-w-44 overflow-hidden rounded-lg border border-line bg-paper p-1 shadow-lg shadow-black/12",
          className,
        )}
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
        "flex items-center gap-2.5 rounded-sm px-2.5 py-1.5 outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-wash [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-pencil",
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
      className={cn("px-2.5 pt-1.5 pb-1 text-xs font-semibold text-pencil", className)}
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
