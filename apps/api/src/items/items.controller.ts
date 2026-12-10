import { BadRequestException, Body, Controller, Get, Inject, Post, Query } from "@nestjs/common";

import type { Item } from "./items.repository.js";
import { ItemsService, type NewItem, newItemSchema } from "./items.service.js";

@Controller("api/items")
export class ItemsController {
  constructor(@Inject(ItemsService) private readonly items: ItemsService) {}

  @Get()
  async list(@Query("limit") limit?: string): Promise<{ items: Item[] }> {
    return { items: await this.items.list(limit === undefined ? undefined : Number(limit) || 50) };
  }

  @Post()
  async create(@Body() body: NewItem): Promise<Item> {
    // The declared type is unverified client input until parsed.
    const parsed = newItemSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("name must be 1-200 characters");
    return this.items.create(parsed.data.name);
  }
}
