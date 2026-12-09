import Dexie, { type Table } from 'dexie';
import type { Bundle } from '../types';

// Keep the original database name and schema so existing bundles remain available.
export const db = new Dexie('StaticLinkDB') as Dexie & {
  // Svelte subscribes to Dexie live queries over this table.
  bundles: Table<Bundle, string>; 
};

db.version(1).stores({
  // 'id' is the primary key. The other fields are indexed for faster queries.
  bundles: 'id, title, createdAt, updatedAt',
});
