export interface Item {
  id: string;
  name: string;
  createdAt: string;
}

export async function listItems(): Promise<Item[]> {
  const response = await fetch("/api/items");
  if (!response.ok) throw new Error(`Listing items failed (${response.status})`);
  const body: { items: Item[] } = await response.json();
  return body.items;
}

export async function createItem(name: string): Promise<Item> {
  const response = await fetch("/api/items", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error(`Creating the item failed (${response.status})`);
  return response.json();
}
