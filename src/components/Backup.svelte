<script lang="ts">
  import saveAs from 'file-saver';
  import { db } from '../../db/db';
  import { makeBackup, parseBackup } from '../../services/backup';
  import { restoreBackup } from '../../services/restoreBackup';
  import type { Bundle } from '../../types';
  let input: HTMLInputElement;
  let pending: Bundle[] | null = null;
  let status = '';
  let busy = false;
  async function backup() {
    try {
      const data = await db.bundles.toArray();
      saveAs(new Blob([makeBackup(data)], { type: 'application/json' }), `linknest-backup-${new Date().toISOString().slice(0, 10)}.json`);
      status = `Backup created with ${data.length} bundles. Keep this unencrypted file private.`;
    } catch { status = 'Could not create backup. Please try again.'; }
  }
  async function choose(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    const file = target.files?.[0]; target.value = '';
    if (!file) return;
    try { pending = parseBackup(await file.text()); status = ''; }
    catch (error) { pending = null; status = error instanceof Error ? error.message : 'Could not read backup.'; }
  }
  async function restore() {
    if (!pending || busy) return;
    busy = true;
    try { const result = await restoreBackup(pending); status = `Restored ${result.added} bundles; skipped ${result.skipped} already present.`; pending = null; }
    catch { status = 'Restore failed; no bundles were imported. Check available storage.'; }
    finally { busy = false; }
  }
</script>
<section class="bg-card border border-border rounded-lg p-4 space-y-3" aria-label="Backup and restore">
  <h2 class="font-semibold">Backup &amp; restore</h2>
  <p class="text-sm text-muted-foreground">Save all bundles, including files and organization, to a private, unencrypted backup.</p>
  <div class="flex flex-wrap gap-2"><button on:click={backup} class="px-3 py-2 text-sm font-medium bg-muted rounded-md hover:bg-accent">Download backup</button><button on:click={() => input.click()} class="px-3 py-2 text-sm font-medium bg-muted rounded-md hover:bg-accent">Restore backup</button><input bind:this={input} type="file" accept=".json,application/json" class="hidden" on:change={choose}/></div>
  {#if pending}<div class="text-sm space-y-2"><p>Restore {pending.length} bundles? Existing bundle IDs will be skipped, not overwritten.</p><div class="flex gap-2"><button disabled={busy} on:click={restore} class="px-3 py-2 bg-primary text-primary-foreground rounded-md">Confirm restore</button><button disabled={busy} on:click={() => pending = null} class="px-3 py-2 bg-muted rounded-md">Cancel</button></div></div>{/if}
  {#if status}<p role="status" class="text-sm text-muted-foreground">{status}</p>{/if}
</section>
