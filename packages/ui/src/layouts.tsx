import { Outlet, useLocation } from "react-router";

import { TabBar } from "./TabBar.js";
import type { Tab } from "./tabs.js";
import { type Tone, useDocumentTone } from "./tone.js";

/** Clears the floating tab bar: its height, its offset and a gap. */
const tabBarClearance = "pb-[calc(64px+max(18px,env(safe-area-inset-bottom))+24px)]";

/** The open tab's screen with the tab bar floating over it. Use it as a layout route. */
export function TabLayout({ tabs }: { tabs: readonly Tab[] }) {
  const { pathname } = useLocation();
  useDocumentTone(tabs.find((tab) => tab.path === pathname)?.tone ?? "light");

  return (
    <>
      <main className={`mx-auto min-h-dvh max-w-md ${tabBarClearance}`}>
        <Outlet />
      </main>
      <TabBar tabs={tabs} />
    </>
  );
}

/** A full-screen page opened on top of a tab, with no tab bar. Use it as a layout route. */
export function OverlayLayout({ tone }: { tone: Tone }) {
  useDocumentTone(tone);

  return (
    <main className="mx-auto min-h-dvh max-w-md pb-[calc(24px+env(safe-area-inset-bottom))]">
      <Outlet />
    </main>
  );
}
