import { TabLayout } from "@app/ui";
import { Navigate, Route, Routes } from "react-router";

import { AboutScreen } from "./screens/AboutScreen.js";
import { ItemsScreen } from "./screens/ItemsScreen.js";
import { tabs } from "./tabs.js";

/**
 * Tabs live under TabLayout. Full-screen pages opened on top of a tab go
 * under an <OverlayLayout tone="light" | "dark"> route, with no tab bar.
 */
export function App() {
  return (
    <Routes>
      <Route element={<TabLayout tabs={tabs} />}>
        <Route index element={<ItemsScreen />} />
        <Route path="about" element={<AboutScreen />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
