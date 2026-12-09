<script lang="ts">
  import { Download, Copy, Trash2, ChevronUp, ChevronDown, Edit } from '@lucide/svelte';
  import saveAs from 'file-saver';
  import { marked } from 'marked';
  import DOMPurify from 'dompurify';
  import { ItemType, type BundleItem } from '../../types';
  import { base64ToBlob } from '../../services/bundleService';
  import { videoSource, webUrl } from '../../utils/media';
  import { updateItem } from '../bundles';
  export let item: BundleItem;
  export let bundleId: string;
  export let index: number;
  export let total: number;
  export let reorderEnabled: boolean;
  export let onMove: (from: number, to: number) => void;
  export let onDelete: (item: BundleItem) => void;
  let editing = false, noteText = '', copied = false;
  $: source = item.type === ItemType.VIDEO ? videoSource(item.url) : null;
  $: validUrl = item.type === ItemType.LINK || item.type === ItemType.IMAGE_LINK ? webUrl(item.url) : null;
  $: previewImage = item.type === ItemType.LINK && item.imageUrl ? webUrl(item.imageUrl) : null;
  $: noteHtml = item.type === ItemType.NOTE ? DOMPurify.sanitize(marked.parse(item.text, { async: false })) : '';
  async function copy(value: string) { try { await navigator.clipboard.writeText(value); copied = true; setTimeout(() => copied = false, 2000); } catch { alert('Could not copy to clipboard.'); } }
  function download() { if (item.type === ItemType.FILE || item.type === ItemType.AUDIO || item.type === ItemType.DRAWING) saveAs(base64ToBlob(item.content, item.mimeType), item.filename); }
  async function toggleChecklist(i: number) { if (item.type !== ItemType.CHECKLIST) return; const items = item.items.map((entry, index) => index === i ? { ...entry, checked: !entry.checked } : entry); await updateItem(bundleId, item.id, { items }); }
  function dragStart(event: DragEvent) { if (event.dataTransfer) { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('application/x-linknest-item', String(index)); } }
  function dragOver(event: DragEvent) { if (reorderEnabled && event.dataTransfer && Array.from(event.dataTransfer.types).includes('application/x-linknest-item')) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }
  function drop(event: DragEvent) { if (!reorderEnabled || !event.dataTransfer) return; const data = event.dataTransfer.getData('application/x-linknest-item'); if (!data) return; event.preventDefault(); const from = Number(data); if (Number.isInteger(from)) onMove(from, index); }
</script>
<article class="bg-card p-4 rounded-lg border border-border flex items-start gap-3 transition-shadow hover:shadow-md" on:dragover={dragOver} on:drop={drop}>
  <button draggable={reorderEnabled} disabled={!reorderEnabled} on:dragstart={dragStart} title="Drag to reorder in manual order" aria-label={`Drag ${item.title} to reorder; use move buttons for keyboard access`} class="cursor-grab text-muted-foreground disabled:opacity-40">⋮⋮</button>
  <div class="flex-grow min-w-0"><div class="flex items-center gap-2"><span class="text-xs uppercase text-primary bg-primary/10 px-2 py-1 rounded">{item.type.replace('_', ' ')}</span><h4 class="font-semibold break-words">{item.title}</h4></div>
  {#if item.type === ItemType.LINK}<div class="mt-2">{#if validUrl}<a href={validUrl} target="_blank" rel="noopener noreferrer" class="text-sm text-primary break-all hover:underline">{item.url}</a>{:else}<p class="text-sm text-destructive">Invalid link</p>{/if}{#if previewImage}<img src={previewImage} alt="" loading="lazy" referrerpolicy="no-referrer" class="mt-2 max-h-40 rounded-md"/>{/if}{#if item.description}<p class="mt-2 text-sm text-muted-foreground">{item.description}</p>{/if}</div>
  {:else if item.type === ItemType.IMAGE_LINK}{#if validUrl}<a href={validUrl} target="_blank" rel="noopener noreferrer"><img src={validUrl} alt={item.title} loading="lazy" referrerpolicy="no-referrer" class="mt-2 max-h-64 max-w-full rounded-md object-contain"/></a><p class="text-xs text-muted-foreground">External image · internet required</p>{:else}<p class="text-destructive">Invalid image URL</p>{/if}
  {:else if item.type === ItemType.VIDEO}{#if source}<div class="mt-2 aspect-video max-w-xl">{#if source.kind === 'embed'}<iframe src={source.url} title={item.title} loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen class="w-full h-full rounded-md"></iframe>{:else}<video src={source.url} controls preload="metadata" class="w-full h-full rounded-md"><track kind="captions"/></video>{/if}</div><p class="text-xs text-muted-foreground">External video · internet required</p>{:else}<p class="text-destructive">Unsupported video URL</p>{/if}
  {:else if item.type === ItemType.NOTE}{#if editing}<textarea bind:value={noteText} aria-label="Edit note" rows="5" class="mt-2 w-full p-2 bg-transparent border border-input rounded-md"></textarea><div class="flex gap-2 justify-end"><button class="px-3 py-1 bg-muted rounded-md" on:click={() => editing = false}>Cancel</button><button class="px-3 py-1 bg-primary text-primary-foreground rounded-md" on:click={async () => { await updateItem(bundleId, item.id, { text: noteText }); editing = false; }}>Save</button></div>{:else}<div class="note-content text-sm max-w-none text-muted-foreground mt-2">{@html noteHtml}</div><button class="text-sm text-primary mt-2" on:click={() => { if (item.type === ItemType.NOTE) noteText = item.text; editing = true; }}><Edit size={14} class="inline"/> Edit note</button>{/if}
  {:else if item.type === ItemType.FILE}{#if item.mimeType.startsWith('image/')}<img src={item.content} alt={item.title} class="mt-2 max-h-48 rounded-md object-contain"/>{:else}<p class="text-sm mt-2">{item.filename} <span class="text-muted-foreground">({(item.size / 1024).toFixed(2)} KB)</span></p>{/if}
  {:else if item.type === ItemType.AUDIO}<audio src={item.content} controls class="w-full mt-2"></audio>
  {:else if item.type === ItemType.DRAWING}<img src={item.content} alt={item.title} class="mt-2 max-h-48 rounded-md border border-border"/>
  {:else if item.type === ItemType.CHECKLIST}<ul class="mt-2 space-y-2">{#each item.items as entry, i (entry.id)}<li><label class="flex items-center gap-2 text-sm"><input type="checkbox" checked={entry.checked} on:change={() => toggleChecklist(i)}/><span class:line-through={entry.checked}>{entry.text}</span></label></li>{/each}</ul>
  {:else if item.type === ItemType.CONTACT}<div class="text-sm text-muted-foreground mt-2 space-y-1">{#if item.phone}<p>Phone: {item.phone}</p>{/if}{#if item.email}<p>Email: {item.email}</p>{/if}{#if item.organization}<p>Organization: {item.organization}</p>{/if}{#if item.address}<p>Address: {item.address}</p>{/if}</div>
  {:else if item.type === ItemType.LOCATION}<a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`} target="_blank" rel="noopener noreferrer" class="block mt-2 text-sm text-primary hover:underline">{item.address || `${item.latitude}, ${item.longitude}`}</a>
  {:else if item.type === ItemType.EMAIL}<p class="text-sm mt-2">To: {item.to}</p><p class="text-sm text-muted-foreground whitespace-pre-wrap">{item.body}</p>
  {:else if item.type === ItemType.CODE}<span class="text-xs uppercase text-muted-foreground">{item.language}</span><pre class="bg-muted p-3 rounded-md mt-2 overflow-x-auto text-sm"><code>{item.code}</code></pre>{/if}</div>
  <div class="flex flex-wrap justify-end items-center gap-1"><button title="Move up" aria-label={`Move ${item.title} up`} disabled={!reorderEnabled || index === 0} on:click={() => onMove(index, index-1)} class="p-1 disabled:opacity-30"><ChevronUp size={16}/></button><button title="Move down" aria-label={`Move ${item.title} down`} disabled={!reorderEnabled || index === total-1} on:click={() => onMove(index, index+1)} class="p-1 disabled:opacity-30"><ChevronDown size={16}/></button>{#if item.type === ItemType.FILE || item.type === ItemType.AUDIO || item.type === ItemType.DRAWING}<button title="Download" aria-label={`Download ${item.title}`} on:click={download} class="p-2 text-muted-foreground hover:text-primary"><Download size={18}/></button>{/if}{#if item.type === ItemType.LINK}<button title="Copy URL" aria-label={`Copy ${item.title} URL`} on:click={() => { if (item.type === ItemType.LINK) copy(item.url); }} class="p-2 text-muted-foreground hover:text-primary">{#if copied}✓{:else}<Copy size={18}/>{/if}</button>{/if}<button title="Delete item" aria-label={`Delete ${item.title}`} on:click={() => onDelete(item)} class="p-2 text-muted-foreground hover:text-destructive"><Trash2 size={18}/></button></div>
</article>
