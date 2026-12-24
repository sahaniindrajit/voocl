import { cn } from "cn";
import { Check } from "lucide-react";
import { Select as SelectPrimitive } from "radix-ui";
import type * as React from "react";

function Select(props: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

function SelectTrigger({
  className,
  placeholder,
  icon,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  placeholder?: string;
  /** Before the value, such as a + on a button that adds. */
  icon?: React.ReactNode;
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "flex h-8 w-full items-center justify-between gap-3 rounded-md border border-field bg-paper px-3 text-left text-md font-medium shadow-lift transition-[border-color,box-shadow] enabled:hover:border-control data-[placeholder]:text-pencil focus-visible:border-leaf focus-visible:shadow-[0_0_0_1px_var(--leaf)] focus-visible:outline-none disabled:cursor-not-allowed disabled:border-line disabled:text-pencil disabled:shadow-none [&>span]:truncate",
        className,
      )}
      {...props}
    >
      {icon}
      <SelectPrimitive.Value placeholder={placeholder} />
      <SelectPrimitive.Icon asChild>
        <svg viewBox="0 0 12 12" className="size-3 shrink-0 fill-none stroke-pencil stroke-[1.5]">
          <path d="M2 4.25 6 8.25l4-4" />
        </svg>
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position="popper"
        sideOffset={4}
        className={cn(
          "z-50 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) overflow-hidden rounded-lg border border-line bg-paper shadow-lg shadow-black/12",
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  hint,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item> & {
  /** After the name in the list only, not in the field, such as the device System default stands for. */
  hint?: React.ReactNode;
}) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "flex items-center justify-between gap-3 rounded-sm px-2.5 py-1.5 outline-none data-[highlighted]:bg-wash data-[state=checked]:font-semibold",
        className,
      )}
      {...props}
    >
      <span className="min-w-0 truncate">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        {hint !== undefined && <span className="font-normal text-pencil">{hint}</span>}
      </span>
      <SelectPrimitive.ItemIndicator>
        <Check className="size-4 text-leaf" aria-hidden="true" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger };
