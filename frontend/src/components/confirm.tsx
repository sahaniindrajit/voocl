import type { ReactNode } from "react";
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
  return (
    <AlertDialog {...(open === undefined ? {} : { open })} onOpenChange={onOpenChange}>
      {children !== undefined && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      <AlertDialogContent>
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
