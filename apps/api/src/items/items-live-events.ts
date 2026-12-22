import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";

import { EventsService } from "../events/events.service.js";
import { ItemsService } from "./items.service.js";

/** Tells open screens that items changed, whether through the API or over MCP. */
@Injectable()
export class ItemsLiveEvents implements OnModuleInit, OnModuleDestroy {
  private unsubscribe?: () => void;

  constructor(
    @Inject(ItemsService) private readonly items: ItemsService,
    @Inject(EventsService) private readonly events: EventsService,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.items.onChange(() => this.events.emit("items"));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }
}
