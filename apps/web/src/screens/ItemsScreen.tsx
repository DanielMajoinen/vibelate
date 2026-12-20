import { BottomSheet, HeaderChip, Screen, useLiveEvents } from "@app/ui";
import { type FormEvent, useCallback, useEffect, useState } from "react";

import { useApi } from "../api/ApiProvider.js";
import type { Item } from "../api/client.js";
import { AppWordmark } from "../AppWordmark.js";

/**
 * The example screen: a list that stays in step with every open phone (and
 * with changes made over MCP) through live events, and a bottom sheet to add
 * to it. Replace it with the app's own screens.
 */
export function ItemsScreen() {
  const api = useApi();
  const [items, setItems] = useState<Item[]>();
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);

  const refresh = useCallback(() => {
    api.listItems().then(
      (next) => {
        setItems(next);
        setError(undefined);
      },
      (cause: Error) => setError(cause.message),
    );
  }, [api]);

  useEffect(refresh, [refresh]);
  useLiveEvents(["items"], refresh);

  return (
    <Screen
      wordmark={<AppWordmark />}
      title="Items"
      chip={items && <HeaderChip>{items.length} saved</HeaderChip>}
    >
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {items?.length === 0 && (
        <p className="mt-4 text-[15px] text-muted-foreground">Nothing here yet.</p>
      )}
      <ul className="mt-6 flex flex-col gap-3">
        {items?.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between rounded-card bg-card px-5 py-4 text-card-foreground"
          >
            <span className="font-heading text-[19px] font-extrabold tracking-tight">
              {item.name}
            </span>
            <time dateTime={item.createdAt} className="text-[13px] text-muted-foreground">
              {new Date(item.createdAt).toLocaleDateString()}
            </time>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="mt-6 h-[52px] w-full rounded-full bg-primary font-heading text-base font-bold text-primary-foreground"
      >
        Add an item
      </button>
      {adding && (
        <NewItemSheet
          onClose={() => setAdding(false)}
          onAdded={(item) => {
            setItems((current) => [item, ...(current ?? [])]);
            setAdding(false);
          }}
        />
      )}
    </Screen>
  );
}

function NewItemSheet({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (item: Item) => void;
}) {
  const api = useApi();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    try {
      onAdded(await api.createItem(name));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  }

  return (
    <BottomSheet label="Add an item" onClose={onClose} showHandle>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label htmlFor="item-name" className="font-heading text-[22px] font-extrabold">
          New item
        </label>
        <input
          id="item-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={200}
          required
          className="h-12 rounded-full border border-input bg-card px-4 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="h-[52px] rounded-full bg-primary font-heading text-base font-bold text-primary-foreground"
        >
          Add
        </button>
      </form>
    </BottomSheet>
  );
}
