import { NavLink } from "react-router";

import { cn } from "./cn.js";
import type { Tab } from "./tabs.js";

/**
 * The floating frosted-glass tab bar. Its light or dark look comes from the
 * document's tone (see useDocumentTone). Two to five tabs fit.
 */
export function TabBar({ tabs }: { tabs: readonly Tab[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(18px,env(safe-area-inset-bottom))] z-40 px-4">
      <nav
        aria-label="Main"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
        className={cn(
          "pointer-events-auto mx-auto grid h-16 max-w-md gap-1 p-1.5",
          "rounded-tab-bar border border-tab-bar-border bg-tab-bar",
          "shadow-tab-bar backdrop-blur-[22px] backdrop-saturate-180 dark:shadow-tab-bar-dark",
        )}
      >
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-tab",
                "text-[11px] font-semibold tracking-[0.2px] transition-colors",
                "outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-tab-active text-tab-active-foreground"
                  : "text-tab-foreground active:bg-foreground/5",
              )
            }
          >
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
