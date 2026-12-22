import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { OverlayLayout, TabLayout } from "./layouts.js";
import type { Tab } from "./tabs.js";

const tabs: readonly Tab[] = [
  { path: "/", label: "Home", tone: "light", icon: null },
  { path: "/night", label: "Night", tone: "dark", icon: null },
];

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<TabLayout tabs={tabs} />}>
          <Route index element={<p>Home screen</p>} />
          <Route path="night" element={<p>Night screen</p>} />
        </Route>
        <Route element={<OverlayLayout tone="dark" />}>
          <Route path="detail" element={<p>Detail screen</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("TabLayout", () => {
  it("shows the screen with a link for each tab and marks the open one", () => {
    renderAt("/");

    expect(screen.getByText("Home screen")).toBeDefined();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.querySelectorAll("a")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Night" }).getAttribute("aria-current")).toBeNull();
  });

  it("gives the document the open tab's tone", () => {
    renderAt("/night");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("uses the light tone for a path with no tab", () => {
    document.documentElement.classList.add("dark");
    renderAt("/");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

describe("OverlayLayout", () => {
  it("shows the page without a tab bar, in its own tone", () => {
    renderAt("/detail");

    expect(screen.getByText("Detail screen")).toBeDefined();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
