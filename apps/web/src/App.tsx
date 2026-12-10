import { type FormEvent, useEffect, useState } from "react";

import { createItem, type Item, listItems } from "./api.js";

export function App() {
  const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();

  useEffect(() => {
    listItems().then(setItems, (cause: Error) => setError(cause.message));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    try {
      const item = await createItem(name);
      setItems((current) => [item, ...current]);
      setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }

  return (
    <main>
      <h1>App Template</h1>
      <form onSubmit={submit}>
        <label htmlFor="name">New item</label>
        <div className="row">
          <input
            id="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={200}
            required
          />
          <button type="submit">Add</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <span>{item.name}</span>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
          </li>
        ))}
      </ul>
    </main>
  );
}
