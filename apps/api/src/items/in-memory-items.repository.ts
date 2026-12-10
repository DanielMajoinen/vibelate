import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";

import { type Item, ItemsRepository } from "./items.repository.js";

/** Process-local storage, used in tests and when the database module is not installed. */
@Injectable()
export class InMemoryItemsRepository extends ItemsRepository {
  private readonly items: Item[] = [];

  async list(limit: number): Promise<Item[]> {
    return this.items.slice(-limit).reverse();
  }

  async create(name: string): Promise<Item> {
    const item = { id: randomUUID(), name, createdAt: new Date().toISOString() };
    this.items.push(item);
    return item;
  }

  async count(): Promise<number> {
    return this.items.length;
  }
}
