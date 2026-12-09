import { render, screen, waitFor, fireEvent } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App.svelte';
import { db } from '../db/db';
import { ItemType } from '../types';

beforeEach(async () => { localStorage.setItem('hasVisited', 'true'); await db.bundles.clear(); });

describe('Svelte LinkNest', () => {
  it('creates a bundle, adds items, organizes and searches it', async () => {
    const user = userEvent.setup(); render(App);
    await user.type(screen.getByLabelText('New bundle title'), 'My project');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    await screen.findByLabelText('Bundle Title');
    await user.click(screen.getByRole('button', { name: 'Add Note' }));
    await user.type(screen.getByLabelText('Content'), 'A memorable sentence');
    await user.click(screen.getByRole('button', { name: 'Add Item' }));
    await screen.findByText('A memorable sentence');
    await user.type(screen.getByLabelText('Folder'), 'Work');
    await user.type(screen.getByLabelText('Tags (comma-separated)'), 'ideas, planning');
    await user.click(screen.getByRole('button', { name: 'Save organization' }));
    await screen.findByText('Organization saved');
    await user.click(screen.getByRole('button', { name: /Back to My Bundles/ }));
    await screen.findByText('My project');
    await user.type(screen.getByLabelText('Search all bundles and contents'), 'memorable');
    expect(screen.getByText('My project')).toBeInTheDocument();
    const saved = (await db.bundles.toArray())[0];
    expect(saved.folder).toBe('Work'); expect(saved.tags).toEqual(['ideas', 'planning']); expect(saved.items[0].type).toBe(ItemType.NOTE);
  });
  it('reads existing IndexedDB bundles and keeps image and video links', async () => {
    await db.bundles.add({ id:'existing', title:'Old bundle', createdAt:'2026-01-01', updatedAt:'2026-01-01', items: [{ id:'img', type:ItemType.IMAGE_LINK, title:'Example image', url:'https://example.com/image.png', createdAt:'2026-01-01' }, { id:'vid', type:ItemType.VIDEO, title:'Example video', url:'https://youtu.be/dQw4w9WgXcQ', createdAt:'2026-01-01' }] });
    const user = userEvent.setup(); render(App);
    await screen.findByText('Old bundle');
    await user.click(screen.getByRole('button', { name:'Open' }));
    expect(await screen.findByAltText('Example image')).toHaveAttribute('src', 'https://example.com/image.png');
    expect(screen.getByTitle('Example video')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });
  it('reorders items using accessible controls and shares the bundle', async () => {
    await db.bundles.add({ id:'order', title:'Order', createdAt:'2026-01-01', updatedAt:'2026-01-01', items: [{ id:'a', type:ItemType.NOTE, title:'First', text:'One', createdAt:'2026-01-01' }, { id:'b', type:ItemType.NOTE, title:'Second', text:'Two', createdAt:'2026-01-01' }] });
    const user = userEvent.setup(); render(App); await screen.findByText('Order'); await user.click(screen.getByRole('button', { name:'Open' }));
    await screen.findByText('First'); await user.click(screen.getByLabelText('Move Second up'));
    await waitFor(async () => expect((await db.bundles.get('order'))?.items.map(i => i.title)).toEqual(['Second', 'First']));
    await user.click(screen.getByRole('button', { name:'Share' }));
    expect(await screen.findByRole('button', { name:'Download .slpkg' })).toBeInTheDocument();
    expect(await screen.findByAltText('QR code containing bundle data')).toBeInTheDocument();
  });
  it('adds an embedded video and accepts pasted image links', async () => {
    await db.bundles.add({ id:'media', title:'Media', createdAt:'2026-01-01', updatedAt:'2026-01-01', items: [] });
    const user = userEvent.setup(); render(App); await screen.findByText('Media'); await user.click(screen.getByRole('button', { name:'Open' }));
    await user.click(await screen.findByRole('button', { name:'Embed Video' }));
    await user.type(screen.getByLabelText('Video URL'), 'https://youtu.be/dQw4w9WgXcQ');
    await user.click(screen.getByRole('button', { name:'Add Item' }));
    expect(await screen.findByTitle('Video')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    const drop = screen.getByRole('region', { name:'Drop or paste images into this bundle' });
    fireEvent.paste(drop, { clipboardData: { files: [], getData: (type: string) => type === 'text/plain' ? 'https://example.com/pic.png' : '' } });
    expect(await screen.findByAltText('Image link')).toHaveAttribute('src', 'https://example.com/pic.png');
    await waitFor(async () => expect((await db.bundles.get('media'))?.items.map(i => i.type)).toEqual([ItemType.VIDEO, ItemType.IMAGE_LINK]));
  });
  it('requires a password to open or share an existing locked bundle', async () => {
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('testpass')))).map(x => x.toString(16).padStart(2, '0')).join('');
    await db.bundles.add({ id:'locked', title:'Private', createdAt:'2026-01-01', updatedAt:'2026-01-01', items: [], isLocked:true, passwordHash:hash });
    const user = userEvent.setup(); render(App); await screen.findByText('Private');
    await user.click(screen.getByRole('button', { name:'Share Private' }));
    await user.type(screen.getByLabelText('Bundle password'), 'wrong'); await user.click(screen.getByRole('button', { name:'Unlock' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect password');
    await user.clear(screen.getByLabelText('Bundle password')); await user.type(screen.getByLabelText('Bundle password'), 'testpass'); await user.click(screen.getByRole('button', { name:'Unlock' }));
    expect(await screen.findByText('Share Bundle')).toBeInTheDocument();
  });
  it('sanitizes potentially unsafe note markup', async () => {
    await db.bundles.add({ id:'safe', title:'Safe', createdAt:'2026-01-01', updatedAt:'2026-01-01', items: [{ id:'n', type:ItemType.NOTE, title:'Note', text:'Hello <img src=x onerror=alert(1)>', createdAt:'2026-01-01' }] });
    const user = userEvent.setup(); const { container } = render(App); await screen.findByText('Safe'); await user.click(screen.getByRole('button', { name:'Open' }));
    await screen.findByText('Note');
    const image = container.querySelector('.note-content img');
    expect(image).not.toHaveAttribute('onerror');
  });

});
