import { type ReactNode, useRef } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type ConfirmProps = {
  /** The button that opens the dialog. Without it, open says whether it's open. */
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  /** One or two short sentences; a second can be kept whole on its own line. */
  description: ReactNode;
  /** What the confirming button says. The same words as the opening one. */
  action: string;
  onConfirm: () => void;
};

/** Asks before something that can't be undone. */
export function Confirm({
  children,
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
}: ConfirmProps) {
  // What had the focus, for a dialog that something else opened.
  const opener = useRef<Element>(null);
  return (
    <AlertDialog {...(open === undefined ? {} : { open })} onOpenChange={onOpenChange}>
      {children !== undefined && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      <AlertDialogContent
        onOpenAutoFocus={() => {
          opener.current = document.activeElement;
        }}
        onCloseAutoFocus={(e) => {
          if (children !== undefined || !(opener.current instanceof HTMLElement)) return;
          e.preventDefault();
          opener.current.focus();
        }}
      >
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <div className="mt-6 flex justify-end gap-2">
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
