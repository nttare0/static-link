<script lang="ts">
  import { ArrowLeft, Download, QrCode, FileCode } from '@lucide/svelte';
  import QRCode from 'qrcode';
  import saveAs from 'file-saver';
  import { getBundle } from '../bundles';
  import { createPackage, exportBundleAsHtml, totalBundleSize } from '../../services/bundleService';
  export let bundleId: string;
  export let onBack: () => void;
  const bundleStore = getBundle(bundleId);
  let qrUrl = '', qrError = '', qrVersion = 0;
  $: bundle = $bundleStore;
  $: data = bundle ? JSON.stringify(bundle) : '';
  $: if (data) generateQr(data);
  async function generateQr(value: string) {
    const version = ++qrVersion;
    if (value.length >= 2048) { qrUrl = ''; qrError = ''; return; }
    try { const result = await QRCode.toDataURL(value, { width: 256, margin: 4, errorCorrectionLevel: 'L' }); if (version === qrVersion) { qrUrl = result; qrError = ''; } }
    catch { if (version === qrVersion) { qrUrl = ''; qrError = 'Could not create a QR code for this bundle.'; } }
  }
  async function downloadPackage() { if (bundle) saveAs(await createPackage(bundle), `${bundle.title.replace(/\s/g, '_')}.slpkg`); }
  function exportHtml() { if (bundle) saveAs(exportBundleAsHtml(bundle), `${bundle.title.replace(/\s/g, '_')}.html`); }
</script>
{#if !bundle}<div class="flex justify-center items-center h-screen"><p>Loading share options...</p></div>{:else}<div class="max-w-2xl mx-auto p-4 sm:p-6 lg:p-8"><header class="mb-6"><button on:click={onBack} class="flex items-center gap-2 text-sm font-medium text-primary hover:underline mb-4"><ArrowLeft size={16}/> Back to Editor</button><h1 class="text-3xl font-bold">Share Bundle</h1><p class="text-muted-foreground truncate">"{bundle.title}"</p></header><div class="space-y-6"><section class="bg-card border border-border p-6 rounded-lg"><div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"><div><h2 class="text-xl font-semibold flex items-center gap-3"><Download class="text-primary"/> Download Package</h2><p class="text-sm text-muted-foreground mt-1">Total size: {(totalBundleSize(bundle) / 1024).toFixed(2)} KB</p></div><button on:click={downloadPackage} class="px-6 py-2 font-semibold text-primary-foreground bg-primary rounded-md">Download .slpkg</button></div><p class="text-xs text-muted-foreground mt-4">The .slpkg file can be imported into another LinkNest app.</p></section><section class="bg-card border border-border p-6 rounded-lg"><div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"><div><h2 class="text-xl font-semibold flex items-center gap-3"><FileCode class="text-indigo-500"/> Export as HTML</h2><p class="text-sm text-muted-foreground mt-1">Creates a single, viewable HTML file.</p></div><button on:click={exportHtml} class="px-6 py-2 font-semibold text-indigo-500 bg-indigo-500/10 rounded-md">Export .html</button></div></section><section class="bg-card border border-border p-6 rounded-lg"><h2 class="text-xl font-semibold flex items-center gap-3"><QrCode class="text-secondary"/> Share via QR Code</h2><p class="text-xs text-muted-foreground mt-2 mb-4">Only available for small bundles (under 2KB). Files, audio, or drawings are usually too large.</p>{#if qrUrl}<div class="flex flex-col items-center"><img src={qrUrl} alt="QR code containing bundle data" class="w-64 max-w-full"/><p class="text-sm text-muted-foreground mt-4 text-center">Scan this QR code with another device to transfer the bundle.</p></div>{:else}<p class="text-sm text-muted-foreground">{qrError || (data.length >= 2048 ? 'This bundle is too large for a single QR code. Use a download option instead.' : 'Generating QR code...')}</p>{/if}</section></div></div>{/if}
