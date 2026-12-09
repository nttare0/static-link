import { liveQuery } from 'dexie';
import { db } from '../db/db';
import type { Bundle, BundleItem } from '../types';

export const bundles = liveQuery(() => db.bundles.orderBy('updatedAt').reverse().toArray());
export const getBundle = (id: string) => liveQuery(() => db.bundles.get(id));
export async function addBundle(title: string) {
  const now = new Date().toISOString();
  const bundle: Bundle = { id: crypto.randomUUID(), title, createdAt: now, updatedAt: now, items: [] };
  await db.bundles.add(bundle);
  return bundle.id;
}
export async function importBundle(data: Omit<Bundle, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString();
  const bundle: Bundle = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  await db.bundles.add(bundle);
  return bundle.id;
}
export async function duplicateBundle(id: string) {
  const original = await db.bundles.get(id);
  if (!original) return;
  await importBundle({ ...original, title: `${original.title} (Copy)` });
}
export async function updateBundle(id: string, changes: Partial<Bundle>) {
  await db.bundles.update(id, { ...changes, updatedAt: new Date().toISOString() });
}
export async function deleteBundle(id: string) { await db.bundles.delete(id); }
async function mutateItems(id: string, mutate: (bundle: Bundle) => void) {
  await db.transaction('rw', db.bundles, async () => {
    const bundle = await db.bundles.get(id);
    if (!bundle) throw new Error('Bundle not found');
    mutate(bundle);
    bundle.updatedAt = new Date().toISOString();
    await db.bundles.put(bundle);
  });
}
export const addItem = (id: string, item: BundleItem) => mutateItems(id, b => { b.items.push(item); });
export const updateItem = (id: string, itemId: string, changes: Partial<BundleItem>) => mutateItems(id, b => {
  const index = b.items.findIndex(item => item.id === itemId);
  if (index >= 0) b.items[index] = { ...b.items[index], ...changes } as BundleItem;
});
export const removeItem = (id: string, itemId: string) => mutateItems(id, b => { b.items = b.items.filter(item => item.id !== itemId); });
export const moveItem = (id: string, from: number, to: number) => mutateItems(id, b => {
  if (from < 0 || from >= b.items.length || to < 0 || to >= b.items.length || from === to) return;
  const [item] = b.items.splice(from, 1); b.items.splice(to, 0, item);
});
export async function hashPassword(password: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
