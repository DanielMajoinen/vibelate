import { Dialog } from "@base-ui/react/dialog";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "./cn.js";

type InitialFocus = ComponentProps<typeof Dialog.Popup>["initialFocus"];

/**
 * A modal dialog that slides up over the screen. It traps focus, gives focus
 * back when it closes, locks page scroll and closes on Escape or a tap on the
 * dimmed area behind it. Mount it only while it is open.
 *
 * The look is set with classes: `popupClassName` and `backdropClassName` are
 * merged over the defaults (a plain sheet on the page background).
 */
export function BottomSheet({
  label,
  onClose,
  children,
  showHandle = false,
  showDoneButton = false,
  initialFocus,
  popupClassName,
  backdropClassName,
}: {
  /** The dialog's accessible name. */
  label: string;
  onClose: () => void;
  children: ReactNode;
  /** A small grab bar at the top of the sheet. */
  showHandle?: boolean;
  /** A full-width "Done" button under the content. */
  showDoneButton?: boolean;
  /** What to focus on open; by default the first control in the sheet. */
  initialFocus?: InitialFocus;
  popupClassName?: string;
  backdropClassName?: string;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={cn("fixed inset-0 z-50 bg-ink/40", backdropClassName)} />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
          <Dialog.Popup
            aria-label={label}
            initialFocus={initialFocus}
            className={cn(
              "relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-background px-5 pt-5 pb-[calc(20px+env(safe-area-inset-bottom))] text-foreground outline-none",
              popupClassName,
            )}
          >
            {showHandle && (
              <div
                aria-hidden="true"
                className="h-[5px] w-10 shrink-0 self-center rounded-[3px] bg-foreground/15"
              />
            )}
            {children}
            {showDoneButton && (
              <button
                type="button"
                onClick={onClose}
                className="mt-4 h-11 w-full rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                Done
              </button>
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
