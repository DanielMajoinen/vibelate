import { useLayoutEffect } from "react";

/** Light (the theme's `:root` colours) or dark (its `.dark` colours). */
export type Tone = "light" | "dark";

/**
 * Applies a screen's tone to the whole document, so the page behind the
 * content, the overscroll area and the iPhone status bar all match it. The
 * status bar colour is read from the theme's `--background`.
 */
export function useDocumentTone(tone: Tone) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", tone === "dark");
    const background = getComputedStyle(root).getPropertyValue("--background").trim();
    if (background === "") return;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
  }, [tone]);
}
