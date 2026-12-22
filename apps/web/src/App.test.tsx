import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "./App.js";
import { ApiClientProvider } from "./api/ApiProvider.js";
import type { ApiClient, Item } from "./api/client.js";

function memoryClient(): ApiClient {
  const items: Item[] = [{ id: "1", name: "First", createdAt: "2026-12-20T00:00:00.000Z" }];
  return {
    listItems: async () => [...items],
    createItem: async (name) => {
      const item = { id: String(items.length + 1), name, createdAt: "2026-12-21T00:00:00.000Z" };
      items.unshift(item);
      return item;
    },
  };
}

function renderApp(path = "/") {
  return render(
    <ApiClientProvider client={memoryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </ApiClientProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe("App", () => {
  it("lists items and adds one from the bottom sheet", async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByText("First")).toBeDefined();
    await user.click(screen.getByRole("button", { name: "Add an item" }));
    await user.type(screen.getByLabelText("New item"), "Second");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Second")).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("switches tabs and the document's tone", async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByRole("link", { name: "About" }));

    expect(screen.getByRole("heading", { name: "About" })).toBeDefined();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("sends unknown paths to the first tab", async () => {
    renderApp("/nowhere");
    expect(await screen.findByRole("heading", { name: "Items" })).toBeDefined();
  });
});
