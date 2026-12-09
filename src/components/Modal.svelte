<script lang="ts">
  export let title: string;
  export let onClose: () => void;
</script>
<svelte:window on:keydown={(event) => { if (event.key === 'Escape') onClose(); }}/>
<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="presentation" on:click={(event) => { if (event.target === event.currentTarget) onClose(); }}>
  <div role="dialog" aria-modal="true" aria-label={title} class="bg-card text-card-foreground rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
    <div class="flex justify-between items-center gap-4 mb-4"><h2 class="text-xl font-bold">{title}</h2><button type="button" aria-label="Close" class="text-2xl text-muted-foreground" on:click={onClose}>×</button></div>
    <slot />
  </div>
</div>
