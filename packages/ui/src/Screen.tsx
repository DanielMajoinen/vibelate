import type { ReactNode } from "react";

import { cn } from "./cn.js";

/** The app's name with a coloured full stop: Saffron on dark screens, Tomato on light. */
export function Wordmark({ children }: { children: ReactNode }) {
  return (
    <span className="font-heading text-wordmark">
      {children}
      <span className="text-wordmark-dot">.</span>
    </span>
  );
}

/** The small pill on the right of the header, such as a date range or a count. */
export function HeaderChip({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-8 items-center rounded-full bg-chip px-3 text-[13px] font-medium text-chip-foreground">
      {children}
    </span>
  );
}

export interface ScreenProps {
  /** Shown top left, usually a <Wordmark>. */
  wordmark: ReactNode;
  /** The big Bricolage headline. */
  title: ReactNode;
  /** Shown top right, usually a <HeaderChip>. */
  chip?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** One tab's screen: the wordmark header, the headline, then the content. */
export function Screen({ wordmark, title, chip, children, className }: ScreenProps) {
  return (
    <div className={cn("px-5 pt-[calc(22px+env(safe-area-inset-top))]", className)}>
      <header className="flex min-h-8 items-center justify-between">
        {wordmark}
        {chip}
      </header>
      <h1 className="mt-[18px] font-heading text-headline">{title}</h1>
      {children}
    </div>
  );
}
