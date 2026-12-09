<script lang="ts">
  import { Package, Plus, Upload, Search, Edit, Share2, Lock, Copy, Trash2 } from '@lucide/svelte';
  import Modal from '../components/Modal.svelte';
  import Backup from '../components/Backup.svelte';
  import { bundles, addBundle, addItem, deleteBundle, duplicateBundle, importBundle, hashPassword } from '../bundles';
  import { bundleMatches } from '../../utils/search';
  import { readPackage } from '../../services/bundleService';
  import { db } from '../../db/db';
  import { webUrl } from '../../utils/media';
  import { ItemType, type Bundle } from '../../types';
  export let onOpen: (id: string) => void;
  export let onShare: (id: string) => void;
  let title = '', query = '', folderFilter = 'all', tagFilter = 'all';
  let quickType: 'link' | 'note' = 'link', quickValue = '';
  let showOnboarding = !localStorage.getItem('hasVisited');
  let unlocking: Bundle | null = null, password = '', passwordError = '';
  let pendingShare = false;
  let deleting: Bundle | null = null;
  let conflict: { existing: Bundle; incoming: Omit<Bundle, 'id' | 'createdAt' | 'updatedAt'> } | null = null;
  let fileInput: HTMLInputElement;
  let status = '';
  let busy = false;
  $: all = $bundles || [];
  $: folders = [...new Set(all.map(b => b.folder).filter((x): x is string => !!x))];
  $: tags = [...new Set(all.flatMap(b => b.tags || []))];
  $: filtered = all.filter(b => bundleMatches(b, query) && (folderFilter === 'all' || (folderFilter === 'unfiled' ? !b.folder : b.folder === folderFilter.slice(7))) && (tagFilter === 'all' || (b.tags || []).includes(tagFilter.slice(4))));
  async function create() { if (!title.trim() || busy) return; busy = true; try { const id = await addBundle(title.trim()); title = ''; onOpen(id); } catch { status = 'Could not create bundle. Check browser storage.'; } finally { busy = false; } }
  function open(bundle: Bundle, share = false) {
    if (bundle.isLocked) { unlocking = bundle; pendingShare = share; password = ''; passwordError = ''; }
    else if (share) onShare(bundle.id); else onOpen(bundle.id);
  }
  async function unlock() { if (!unlocking) return; if (await hashPassword(password) !== unlocking.passwordHash) { passwordError = 'Incorrect password. Please try again.'; return; } const id = unlocking.id; unlocking = null; if (pendingShare) onShare(id); else onOpen(id); }
  async function processFile(file: File) {
    try {
      const incoming = await readPackage(file);
      const existing = all.find(b => b.title === incoming.title);
      if (existing) conflict = { existing, incoming };
      else onOpen(await importBundle(incoming));
    } catch { status = 'Failed to import bundle. The file may be corrupt or in the wrong format.'; }
  }
  async function choose(event: Event) { const input = event.currentTarget as HTMLInputElement; const file = input.files?.[0]; input.value = ''; if (file) await processFile(file); }
  async function resolveConflict(replace: boolean) {
    if (!conflict) return;
    try {
      const selected = conflict;
      const id = await db.transaction('rw', db.bundles, async () => {
        if (replace) await deleteBundle(selected.existing.id);
        return importBundle({ ...selected.incoming, title: replace ? selected.incoming.title : `${selected.incoming.title} (Copy)` });
      });
      conflict = null; onOpen(id);
    }
    catch { status = 'Could not import bundle.'; }
  }
  async function quickShare() {
    const text = quickValue.trim(); if (!text || busy) return;
    const url = quickType === 'link' ? webUrl(text) : null;
    if (quickType === 'link' && !url) { status = 'Enter a valid HTTP or HTTPS link.'; return; }
    busy = true;
    try {
      const id = await addBundle(`${quickType === 'link' ? 'Quick Link' : 'Quick Note'} - ${new Date().toLocaleString()}`);
      const base = { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      if (quickType === 'link' && url) await addItem(id, { ...base, type: ItemType.LINK, title: url, url });
      else await addItem(id, { ...base, type: ItemType.NOTE, title: 'Quick Note', text });
      quickValue = ''; onShare(id);
    } catch { status = 'Could not create quick share.'; } finally { busy = false; }
  }
  async function drop(event: DragEvent) { event.preventDefault(); const file = event.dataTransfer?.files[0]; if (file?.name.endsWith('.slpkg')) await processFile(file); else if (file) status = 'Please drop a .slpkg file.'; }
</script>
<div class="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8" on:dragover|preventDefault on:drop={drop} role="region" aria-label="Bundle library">
  <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4"><div><h1 class="text-3xl font-bold tracking-tight">My Bundles</h1><p class="text-muted-foreground">Create, manage, and search your offline content bundles.</p></div><button class="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary bg-primary/10 rounded-md hover:bg-primary/20" on:click={() => fileInput.click()}><Upload size={18}/> Import Bundle</button><input bind:this={fileInput} type="file" accept=".slpkg" class="hidden" on:change={choose}/></div>
  {#if status}<p role="status" class="mb-4 text-sm text-destructive">{status}</p>{/if}
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
    <div class="lg:col-span-2 space-y-8">
      <form on:submit|preventDefault={create} class="bg-card border border-border p-6 rounded-lg"><h2 class="text-lg font-semibold mb-4">Create New Bundle</h2><div class="flex flex-col sm:flex-row gap-2"><input bind:value={title} aria-label="New bundle title" placeholder="Enter bundle title..." class="flex-grow px-4 py-2 bg-transparent border border-input rounded-md"/><button disabled={!title.trim() || busy} class="flex justify-center items-center gap-2 px-6 py-2 font-semibold text-primary-foreground bg-primary rounded-md disabled:opacity-50"><Plus size={20}/> Create</button></div></form>
      <div><div class="relative mb-4"><Search class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20}/><input bind:value={query} placeholder="Search bundles and their contents..." aria-label="Search all bundles and contents" class="w-full pl-10 pr-4 py-2 bg-card border border-input rounded-md"/></div>
        <div class="flex flex-wrap gap-3 mb-4"><label class="text-sm text-muted-foreground">Folder <select bind:value={folderFilter} class="ml-2 px-2 py-1 bg-card border border-input rounded-md text-foreground"><option value="all">All folders</option><option value="unfiled">Unfiled</option>{#each folders as folder}<option value={`folder:${folder}`}>{folder}</option>{/each}</select></label><label class="text-sm text-muted-foreground">Tag <select bind:value={tagFilter} class="ml-2 px-2 py-1 bg-card border border-input rounded-md text-foreground"><option value="all">All tags</option>{#each tags as tag}<option value={`tag:${tag}`}>{tag}</option>{/each}</select></label></div>
        {#if filtered.length}<div class="grid grid-cols-1 md:grid-cols-2 gap-6">{#each filtered as bundle (bundle.id)}<article class="bg-card border border-border rounded-lg shadow-sm flex flex-col"><div class="p-5 flex-grow"><div class="flex items-center gap-2 mb-2">{#if bundle.isLocked}<Lock size={16}/>{/if}<h3 class="text-lg font-bold break-all">{bundle.title}</h3></div><div class="flex flex-wrap gap-1 mb-2">{#if bundle.folder}<span class="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">📁 {bundle.folder}</span>{/if}{#each bundle.tags || [] as tag}<span class="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full">#{tag}</span>{/each}</div><p class="text-sm text-muted-foreground">{bundle.items.length} {bundle.items.length === 1 ? 'item' : 'items'}</p></div><div class="bg-muted/50 p-3 rounded-b-lg flex flex-wrap justify-between items-center gap-2 border-t border-border"><p class="text-xs text-muted-foreground">Updated: {new Date(bundle.updatedAt).toLocaleDateString()}</p><div class="flex items-center gap-1"><button title="Duplicate" aria-label={`Duplicate ${bundle.title}`} class="p-2 rounded hover:bg-accent" on:click={() => duplicateBundle(bundle.id)}><Copy size={16}/></button><button title="Delete" aria-label={`Delete ${bundle.title}`} class="p-2 rounded hover:bg-accent" on:click={() => deleting = bundle}><Trash2 size={16}/></button><button title="Share" aria-label={`Share ${bundle.title}`} class="p-2 rounded hover:bg-accent" on:click={() => open(bundle, true)}><Share2 size={16}/></button><button on:click={() => open(bundle)} class="flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-primary-foreground bg-primary rounded-md"><Edit size={14}/> Open</button></div></div></article>{/each}</div>{:else}<div class="text-center py-16 px-6 bg-card border-2 border-dashed border-border rounded-lg"><Package size={48} class="mx-auto text-muted-foreground"/><h3 class="mt-4 text-xl font-semibold">{all.length ? 'No Matching Bundles' : 'No Bundles Yet'}</h3><p class="mt-2 text-muted-foreground">{all.length ? 'Try adjusting your search or filters.' : 'Create your first bundle or try a Quick Share!'}</p></div>{/if}
      </div>
    </div>
    <div class="lg:col-span-1 lg:sticky lg:top-24 space-y-6"><section class="bg-card border border-border p-5 rounded-lg"><h2 class="text-lg font-semibold mb-4">Quick Share</h2><div class="flex border-b border-border mb-4"><button on:click={() => {quickType = 'link'; quickValue = '';}} class={`px-4 py-2 text-sm ${quickType === 'link' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground'}`}>Link</button><button on:click={() => {quickType = 'note'; quickValue = '';}} class={`px-4 py-2 text-sm ${quickType === 'note' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground'}`}>Note</button></div>{#if quickType === 'link'}<input type="url" bind:value={quickValue} aria-label="Quick link" placeholder="https://example.com" class="w-full px-4 py-2 bg-transparent border border-input rounded-md"/>{:else}<textarea bind:value={quickValue} aria-label="Quick note" placeholder="Type a quick note..." rows="3" class="w-full px-4 py-2 bg-transparent border border-input rounded-md"></textarea>{/if}<button on:click={quickShare} disabled={busy || !quickValue.trim()} class="mt-4 w-full px-6 py-2 font-semibold text-secondary-foreground bg-secondary rounded-md disabled:opacity-50">Create &amp; Share</button></section><Backup/></div>
  </div>
</div>
{#if showOnboarding}<Modal title="Welcome to LinkNest!" onClose={() => { localStorage.setItem('hasVisited', 'true'); showOnboarding = false; }}><div class="space-y-4"><p>LinkNest helps you create and share bundles of content that work offline.</p><ol class="list-decimal pl-5 space-y-2 text-sm"><li>Create a bundle for your links, notes, and files.</li><li>Add your content.</li><li>Download a .slpkg file to share offline.</li></ol><p class="text-sm text-muted-foreground">External image and video links require internet. Bundles are stored in your browser.</p><button class="px-4 py-2 bg-primary text-primary-foreground rounded-md" on:click={() => { localStorage.setItem('hasVisited', 'true'); showOnboarding = false; }}>Got it, let's start!</button></div></Modal>{/if}
{#if unlocking}<Modal title={`Unlock "${unlocking.title}"`} onClose={() => unlocking = null}><form on:submit|preventDefault={unlock} class="space-y-4"><p>Enter the password to continue.</p><input type="password" bind:value={password} aria-label="Bundle password" required class="w-full p-2 bg-transparent border border-input rounded-md"/>{#if passwordError}<p role="alert" class="text-destructive">{passwordError}</p>{/if}<button class="px-4 py-2 bg-primary text-primary-foreground rounded-md">Unlock</button></form></Modal>{/if}
{#if deleting}<Modal title="Confirm Deletion" onClose={() => deleting = null}><p>Delete the bundle "{deleting.title}"? This cannot be undone.</p><div class="flex justify-end gap-2 mt-4"><button class="px-4 py-2 bg-muted rounded-md" on:click={() => deleting = null}>Cancel</button><button class="px-4 py-2 bg-destructive text-destructive-foreground rounded-md" on:click={async () => { if (deleting) await deleteBundle(deleting.id); deleting = null; }}>Delete</button></div></Modal>{/if}
{#if conflict}<Modal title="Import Conflict" onClose={() => conflict = null}><p>A bundle named "{conflict.existing.title}" already exists.</p><div class="flex justify-end gap-2 mt-4"><button class="px-4 py-2 bg-muted rounded-md" on:click={() => conflict = null}>Cancel</button><button class="px-4 py-2 bg-secondary text-secondary-foreground rounded-md" on:click={() => resolveConflict(false)}>Keep Both</button><button class="px-4 py-2 bg-primary text-primary-foreground rounded-md" on:click={() => resolveConflict(true)}>Replace</button></div></Modal>{/if}
