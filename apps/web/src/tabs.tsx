import { type Tab, TabIcon } from "@app/ui";

/** The tabs, in order. Each tab picks the tone its screen is drawn in. */
export const tabs: readonly Tab[] = [
  {
    path: "/",
    label: "Items",
    tone: "light",
    icon: (
      <TabIcon>
        <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
      </TabIcon>
    ),
  },
  {
    path: "/about",
    label: "About",
    tone: "dark",
    icon: (
      <TabIcon>
        <path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z" />
      </TabIcon>
    ),
  },
];
