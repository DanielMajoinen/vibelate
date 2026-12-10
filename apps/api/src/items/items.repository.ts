export interface Item {
  id: string;
  name: string;
  createdAt: string;
}

/** Storage port for items. The example feature; replace it with your own domain. */
export abstract class ItemsRepository {
  abstract list(limit: number): Promise<Item[]>;
  abstract create(name: string): Promise<Item>;
  abstract count(): Promise<number>;
}
