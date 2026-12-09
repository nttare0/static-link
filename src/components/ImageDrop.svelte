<script lang="ts">
  import { Image } from '@lucide/svelte';
  import { addItem } from '../bundles';
  import { ItemType } from '../../types';
  import { imageUrlFromTransfer } from '../../utils/media';
  import { calculateChecksum, fileToBase64 } from '../../services/bundleService';
  export let bundleId: string;
  let dragging = false, busy = false, status = '';
  async function receive(data: DataTransfer) {
    const files = Array.from(data.files).filter(file => file.type.startsWith('image/'));
    const url = files.length ? null : imageUrlFromTransfer(data);
    if (!files.length && !url) { status = 'No image found. Try copying an image or an image address.'; return; }
    busy = true; status = 'Adding image...';
    try {
      for (const file of files) {
        const id = crypto.randomUUID(), name = file.name || `image.${file.type.split('/')[1] || 'png'}`;
        await addItem(bundleId, { id, createdAt: new Date().toISOString(), type: ItemType.FILE, title: name, filename: `${id}-${name}`, mimeType: file.type, size: file.size, content: await fileToBase64(file), checksum: await calculateChecksum(file) });
      }
      if (url) await addItem(bundleId, { id: crypto.randomUUID(), createdAt: new Date().toISOString(), type: ItemType.IMAGE_LINK, title: 'Image link', url });
      status = files.length ? `${files.length} image${files.length === 1 ? '' : 's'} added.` : 'Image link added. It requires an internet connection.';
    } catch { status = 'Could not add the image. Check your browser storage and try again.'; }
    finally { busy = false; }
  }
</script>
<div class="mb-6"><!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div tabindex="0" role="region" aria-label="Drop or paste images into this bundle" aria-describedby="image-drop-help" on:dragenter|preventDefault={() => dragging = true} on:dragover|preventDefault on:dragleave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) dragging = false; }} on:drop|preventDefault={(e) => { dragging = false; if (!busy && e.dataTransfer) receive(e.dataTransfer); }} on:paste|preventDefault={(e) => { if (!busy && e.clipboardData) receive(e.clipboardData); }} class={`rounded-lg border-2 border-dashed p-5 text-center focus:outline-none focus:ring-2 focus:ring-primary ${dragging ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}><Image size={24} class="mx-auto mb-2 text-primary"/><p class="font-semibold">Drop images here or click and paste</p><p id="image-drop-help" class="mt-1 text-sm text-muted-foreground">Copy an image from the web or your device, click here, then press Ctrl+V (⌘+V on Mac). Image links need internet.</p></div><p role="status" class="mt-2 text-sm text-muted-foreground">{status}</p></div>
