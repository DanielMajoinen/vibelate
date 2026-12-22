import { Module } from "@nestjs/common";

// >>> module:database
import { DrizzleItemsRepository } from "./drizzle-items.repository.js";
// <<< module:database
// >>> !module:database
// import { InMemoryItemsRepository } from "./in-memory-items.repository.js";
// <<< !module:database
import { ItemsLiveEvents } from "./items-live-events.js";
import { ItemsController } from "./items.controller.js";
import { ItemsRepository } from "./items.repository.js";
import { ItemsService } from "./items.service.js";

@Module({
  controllers: [ItemsController],
  providers: [
    ItemsService,
    ItemsLiveEvents,
    // >>> module:database
    { provide: ItemsRepository, useClass: DrizzleItemsRepository },
    // <<< module:database
    // >>> !module:database
    // { provide: ItemsRepository, useClass: InMemoryItemsRepository },
    // <<< !module:database
  ],
  exports: [ItemsService],
})
export class ItemsModule {}
