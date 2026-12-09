<script lang="ts">
  import { onMount } from 'svelte';
  import { Link, Sun, Moon, Monitor } from '@lucide/svelte';
  import Home from './screens/Home.svelte';
  import Editor from './screens/Editor.svelte';
  import Share from './screens/Share.svelte';
  let screen: 'home' | 'editor' | 'share' = 'home';
  let activeId = '';
  let theme: 'light' | 'dark' | 'system' = (localStorage.getItem('theme') as typeof theme) || 'system';
  function applyTheme() {
    document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches));
    localStorage.setItem('theme', theme);
  }
  function cycleTheme() { theme = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'; applyTheme(); }
  onMount(() => {
    applyTheme();
    const media = matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  });
  function home() { screen = 'home'; activeId = ''; }
  function open(id: string) { activeId = id; screen = 'editor'; }
  function share(id: string) { activeId = id; screen = 'share'; }
</script>

<div class="flex flex-col min-h-screen bg-background">
  <header class="bg-background/95 backdrop-blur-sm border-b border-border sticky top-0 z-40">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center h-16">
      <div class="flex items-center gap-3"><Link size={28} class="text-primary"/><span class="text-2xl font-bold tracking-tight text-foreground">LinkNest</span></div>
      <button on:click={cycleTheme} aria-label="Change theme" title={`Theme: ${theme}`} class="p-2 rounded-md hover:bg-accent text-muted-foreground">{#if theme === 'light'}<Sun size={20}/>{:else if theme === 'dark'}<Moon size={20}/>{:else}<Monitor size={20}/>{/if}</button>
    </div>
  </header>
  <main class="flex-grow">
    {#if screen === 'home'}<Home onOpen={open} onShare={share}/>{:else if screen === 'editor'}<Editor bundleId={activeId} onBack={home} onShare={share}/>{:else}<Share bundleId={activeId} onBack={() => screen = 'editor'}/>{/if}
  </main>
</div>
