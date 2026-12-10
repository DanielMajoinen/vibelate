import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";

import { type Item, ItemsRepository } from "./items.repository.js";

export const newItemSchema = z.object({ name: z.string().trim().min(1).max(200) });
export type NewItem = z.infer<typeof newItemSchema>;

type ChangeListener = () => void;

@Injectable()
export class ItemsService {
  private readonly listeners = new Set<ChangeListener>();

  constructor(@Inject(ItemsRepository) private readonly repository: ItemsRepository) {}

  list(limit = 50): Promise<Item[]> {
    return this.repository.list(Math.min(Math.max(limit, 1), 100));
  }

  count(): Promise<number> {
    return this.repository.count();
  }

  async create(name: string): Promise<Item> {
    const item = await this.repository.create(newItemSchema.parse({ name }).name);
    for (const listener of this.listeners) listener();
    return item;
  }

  /** Notifies integrations (such as Home Assistant) after each change. */
  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
