import type { ReactNode } from "react";

import type { Tone } from "./tone.js";

/** One tab in the floating tab bar. */
export interface Tab {
  /** The route the tab opens; "/" matches only the index route. */
  path: string;
  label: string;
  /** The tone the document takes while this tab is open. */
  tone: Tone;
  /** A 20px icon drawn with `currentColor`, such as <TabIcon> or a lucide icon. */
  icon: ReactNode;
}
