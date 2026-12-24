import { CaretUpDownIcon, CheckIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { Select as SelectPrimitive } from "radix-ui";
import type * as React from "react";
import { floating } from "@/components/ui/dropdown-menu";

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
        "flex h-8 w-full items-center justify-between gap-2 rounded-md border border-field bg-paper pr-2 pl-3 text-left text-md font-medium transition-[border-color,box-shadow,opacity,background-color] focus-visible:border-accent focus-visible:shadow-[0_0_0_2px_var(--accent)] focus-visible:outline-none enabled:hover:border-pencil disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-pencil [&>span]:truncate",
        className,
      )}
      {...props}
    >
      {icon}
      <SelectPrimitive.Value placeholder={placeholder} />
      <SelectPrimitive.Icon asChild>
        <CaretUpDownIcon className="size-3.5 shrink-0 text-pencil" weight="bold" />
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
          floating,
          "max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width)",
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
  before,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item> & {
  /** After the name in the list only, not in the field, such as the device System default stands for. */
  hint?: React.ReactNode;
  /** Before the name in the list only, such as an app's icon. */
  before?: React.ReactNode;
}) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-md outline-none data-[highlighted]:bg-fill-soft data-[state=checked]:font-semibold",
        className,
      )}
      {...props}
    >
      {before}
      <span className="mr-auto min-w-0 truncate">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
        {hint !== undefined && <span className="font-normal text-pencil">{hint}</span>}
      </span>
      <SelectPrimitive.ItemIndicator>
        <CheckIcon className="size-4 text-accent" weight="bold" aria-hidden="true" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger };
