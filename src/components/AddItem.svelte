<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Link, Image, Video, NotebookText, File, Code2, Mic, ListChecks, Contact, MapPin, PenSquare, Mail } from '@lucide/svelte';
  import { ItemType, type BundleItem } from '../../types';
  import { addItem } from '../bundles';
  import { calculateChecksum, fileToBase64 } from '../../services/bundleService';
  import { fetchLinkPreview, type LinkPreview } from '../../services/linkPreview';
  import { webUrl, videoSource } from '../../utils/media';
  export let bundleId: string;
  let active: ItemType | null = null;
  let title = '', url = '', text = '', language = 'javascript', checklistText = '', checklist: string[] = [];
  let firstName = '', lastName = '', phone = '', email = '', organization = '', address = '', to = '', subject = '', body = '';
  let latitude = 0, longitude = 0;
  let file: globalThis.File | null = null, preview: LinkPreview = {}, message = '', busy = false;
  let canvas: HTMLCanvasElement, drawing = false;
  let recorder: MediaRecorder | null = null, stream: MediaStream | null = null, chunks: Blob[] = [], audioBlob: Blob | null = null, audioUrl = '', duration = 0, timer: ReturnType<typeof setInterval> | undefined, recording = false;
  let previewVersion = 0, mediaVersion = 0;
  const options = [
    { type: ItemType.LINK, label: 'Add Link', icon: Link, color: 'text-primary' }, { type: ItemType.IMAGE_LINK, label: 'Image Link', icon: Image, color: 'text-purple-500' },
    { type: ItemType.VIDEO, label: 'Embed Video', icon: Video, color: 'text-red-500' }, { type: ItemType.NOTE, label: 'Add Note', icon: NotebookText, color: 'text-secondary' },
    { type: ItemType.FILE, label: 'Add File', icon: File, color: 'text-orange-500' }, { type: ItemType.CODE, label: 'Add Code', icon: Code2, color: 'text-yellow-500' },
    { type: ItemType.AUDIO, label: 'Record Audio', icon: Mic, color: 'text-red-500' }, { type: ItemType.CHECKLIST, label: 'New Checklist', icon: ListChecks, color: 'text-indigo-500' },
    { type: ItemType.CONTACT, label: 'Add Contact', icon: Contact, color: 'text-teal-500' }, { type: ItemType.LOCATION, label: 'Add Location', icon: MapPin, color: 'text-green-500' },
    { type: ItemType.DRAWING, label: 'New Drawing', icon: PenSquare, color: 'text-purple-500' }, { type: ItemType.EMAIL, label: 'Add Email', icon: Mail, color: 'text-blue-500' }
  ];
  function stopMedia() { if (recorder && recorder.state !== 'inactive') recorder.stop(); stream?.getTracks().forEach(track => track.stop()); stream = null; if (timer) clearInterval(timer); timer = undefined; recording = false; }
  function reset() { mediaVersion++; stopMedia(); if (audioUrl) URL.revokeObjectURL(audioUrl); audioUrl = ''; audioBlob = null; active = null; title = url = text = checklistText = firstName = lastName = phone = email = organization = address = to = subject = body = ''; checklist = []; file = null; preview = {}; message = ''; latitude = longitude = duration = 0; previewVersion++; }
  onDestroy(() => { mediaVersion++; stopMedia(); if (audioUrl) URL.revokeObjectURL(audioUrl); });
  async function loadPreview() { const version = ++previewVersion; busy = true; message = 'Loading preview...'; try { const result = await fetchLinkPreview(url); if (version !== previewVersion) return; preview = result; if (!title.trim() && result.title) title = result.title; message = 'Preview loaded.'; } catch { if (version === previewVersion) message = 'Preview unavailable. The site may block cross-origin access; you can still add the link.'; } finally { if (version === previewVersion) busy = false; } }
  function urlChanged() { previewVersion++; preview = {}; busy = false; message = ''; }
  async function startRecording() {
    const version = ++mediaVersion;
    try {
      const currentStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (version !== mediaVersion) { currentStream.getTracks().forEach(track => track.stop()); return; }
      stream = currentStream; chunks = [];
      const current = new MediaRecorder(currentStream); recorder = current;
      current.ondataavailable = e => { if (e.data.size && version === mediaVersion) chunks.push(e.data); };
      current.onstop = () => {
        currentStream.getTracks().forEach(track => track.stop());
        if (stream === currentStream) stream = null;
        if (version !== mediaVersion) return;
        audioBlob = new Blob(chunks, { type: current.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        audioUrl = URL.createObjectURL(audioBlob);
      };
      current.start(); recording = true; duration = 0; timer = setInterval(() => duration++, 1000);
    } catch { if (version === mediaVersion) message = 'Could not start recording. Check microphone permissions.'; }
  }
  function draw(event: PointerEvent, start = false) { if (!canvas) return; const context = canvas.getContext('2d'); if (!context) return; const rect = canvas.getBoundingClientRect(); const x = (event.clientX - rect.left) * canvas.width / rect.width, y = (event.clientY - rect.top) * canvas.height / rect.height; if (start) { drawing = true; canvas.setPointerCapture(event.pointerId); context.beginPath(); context.moveTo(x, y); context.lineCap = 'round'; context.lineWidth = 3; context.strokeStyle = '#111827'; } else if (drawing) { context.lineTo(x, y); context.stroke(); } }
  function locate() { if (!navigator.geolocation) { message = 'Geolocation is not supported.'; return; } message = 'Fetching location...'; navigator.geolocation.getCurrentPosition(p => { latitude = p.coords.latitude; longitude = p.coords.longitude; message = ''; }, e => message = e.message); }
  async function submit() {
    if (!active || busy) return;
    busy = true; message = '';
    const base = { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    try {
      let item: BundleItem;
      switch (active) {
        case ItemType.LINK: { const value = webUrl(url); if (!value) throw new Error('Enter a valid HTTP or HTTPS URL.'); item = { ...base, type: active, title: title.trim() || value, url: value, description: preview.description, imageUrl: preview.imageUrl }; break; }
        case ItemType.IMAGE_LINK: { const value = webUrl(url); if (!value) throw new Error('Enter a valid HTTP or HTTPS image URL.'); item = { ...base, type: active, title: title.trim() || 'Image link', url: value }; break; }
        case ItemType.VIDEO: { const value = webUrl(url); if (!value || !videoSource(value)) throw new Error('Use a YouTube, Vimeo, MP4, WebM, or OGV URL.'); item = { ...base, type: active, title: title.trim() || 'Video', url: value }; break; }
        case ItemType.NOTE: if (!text.trim()) throw new Error('Enter a note.'); item = { ...base, type: active, title: title.trim() || `Note ${new Date().toLocaleTimeString()}`, text }; break;
        case ItemType.FILE: if (!file) throw new Error('Choose a file.'); item = { ...base, type: active, title: file.name, filename: file.name, mimeType: file.type, size: file.size, content: await fileToBase64(file), checksum: await calculateChecksum(file) }; break;
        case ItemType.CODE: if (!title.trim() || !text.trim()) throw new Error('Enter a title and code.'); item = { ...base, type: active, title: title.trim(), language, code: text }; break;
        case ItemType.CHECKLIST: if (!title.trim() || !checklist.length) throw new Error('Enter a title and at least one checklist item.'); item = { ...base, type: active, title: title.trim(), items: checklist.map(t => ({ id: crypto.randomUUID(), text: t, checked: false })) }; break;
        case ItemType.CONTACT: if (!firstName.trim() && !lastName.trim()) throw new Error('Enter a name.'); item = { ...base, type: active, title: `${firstName} ${lastName}`.trim(), firstName, lastName, phone, email, organization, address }; break;
        case ItemType.LOCATION: item = { ...base, type: active, title: address || `Location (${latitude}, ${longitude})`, latitude: Number(latitude), longitude: Number(longitude), address }; break;
        case ItemType.EMAIL: if (!to.trim() || !subject.trim()) throw new Error('Enter a recipient and subject.'); item = { ...base, type: active, title: subject, to, subject, body }; break;
        case ItemType.DRAWING: { const content = canvas.toDataURL('image/png'); item = { ...base, type: active, title: `Drawing ${new Date().toLocaleString()}`, filename: `drawing-${base.id}.png`, mimeType: 'image/png', size: atob(content.split(',')[1]).length, content }; break; }
        case ItemType.AUDIO: { if (!audioBlob) throw new Error('Record audio first.'); const finalTitle = title.trim() || `Audio Recording ${new Date().toLocaleString()}`; const mimeType = audioBlob.type || 'audio/webm'; const extension = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm'; const audioFile = new globalThis.File([audioBlob], `recording-${base.id}.${extension}`, { type: mimeType }); item = { ...base, type: active, title: finalTitle, filename: audioFile.name, mimeType, size: audioFile.size, content: await fileToBase64(audioFile), duration }; break; }
        default: throw new Error('Unsupported item.');
      }
      await addItem(bundleId, item); reset();
    } catch (error) { message = error instanceof Error ? error.message : 'Could not add item.'; }
    finally { busy = false; }
  }
</script>
<div class="my-6">
{#if !active}<div class="grid grid-cols-3 md:grid-cols-5 gap-4">{#each options as option}<button type="button" on:click={() => active = option.type} class="flex flex-col items-center justify-center p-4 bg-card border border-border rounded-lg hover:bg-accent hover:border-primary/50 transition-colors shadow-sm text-center"><svelte:component this={option.icon} size={24} class={option.color}/><span class="font-semibold mt-2 text-xs">{option.label}</span></button>{/each}</div>
{:else}<form on:submit|preventDefault={submit} class="p-4 bg-card border border-border rounded-lg space-y-4"><h3 class="text-lg font-medium text-center">{options.find(option => option.type === active)?.label}</h3>
  {#if active === ItemType.LINK || active === ItemType.IMAGE_LINK || active === ItemType.VIDEO}
    <label class="block text-sm text-muted-foreground">{active === ItemType.IMAGE_LINK ? 'Image URL' : active === ItemType.VIDEO ? 'Video URL' : 'URL'}<input type="url" bind:value={url} on:input={urlChanged} required placeholder="https://example.com" class="mt-1 w-full p-2 bg-transparent border border-input rounded-md text-foreground"/></label>
    {#if active === ItemType.LINK}<button type="button" on:click={loadPreview} disabled={busy || !url} class="px-3 py-2 text-sm bg-muted rounded-md disabled:opacity-50">{busy ? 'Loading...' : 'Fetch link preview'}</button><p class="text-xs text-muted-foreground">Fetched directly from the website; some sites block previews.</p>{#if preview.imageUrl}<img src={preview.imageUrl} alt="Link preview" referrerpolicy="no-referrer" class="max-h-32 rounded-md"/>{/if}{#if preview.description}<p class="text-sm text-muted-foreground">{preview.description}</p>{/if}{:else}<p class="text-sm text-muted-foreground">External media requires an internet connection. {active === ItemType.VIDEO ? 'Supports YouTube, Vimeo and direct video files.' : ''}</p>{/if}
    <label class="block text-sm text-muted-foreground">Title (optional)<input bind:value={title} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md text-foreground"/></label>
  {:else if active === ItemType.NOTE || active === ItemType.CODE}<label class="block text-sm text-muted-foreground">Title {active === ItemType.NOTE ? '(optional)' : ''}<input bind:value={title} required={active === ItemType.CODE} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md text-foreground"/></label>{#if active === ItemType.CODE}<label class="block text-sm text-muted-foreground">Language<select bind:value={language} class="mt-1 w-full p-2 bg-card border border-input rounded-md text-foreground">{#each ['plaintext','javascript','typescript','python','java','csharp','php','ruby','go','swift','kotlin','rust','html','css','sql','bash','json','yaml'] as lang}<option value={lang}>{lang}</option>{/each}</select></label>{/if}<label class="block text-sm text-muted-foreground">{active === ItemType.CODE ? 'Code' : 'Content'}<textarea bind:value={text} rows="5" required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md text-foreground"></textarea></label>
  {:else if active === ItemType.FILE}<label class="block text-sm text-muted-foreground">Select file<input type="file" required on:change={(e) => file = (e.currentTarget as HTMLInputElement).files?.[0] || null} class="mt-1 block w-full text-sm"/></label>
  {:else if active === ItemType.CHECKLIST}<label class="block text-sm text-muted-foreground">Title<input bind:value={title} required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md text-foreground"/></label><ul>{#each checklist as entry, i}<li class="p-2 bg-muted rounded mb-1 flex justify-between">{entry}<button type="button" aria-label={`Remove ${entry}`} on:click={() => checklist = checklist.filter((_, index) => index !== i)}>×</button></li>{/each}</ul><div class="flex gap-2"><input bind:value={checklistText} on:keydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (checklistText.trim()) checklist = [...checklist, checklistText.trim()]; checklistText = ''; } }} placeholder="New item..." aria-label="New checklist item" class="flex-grow p-2 bg-transparent border border-input rounded-md"/><button type="button" class="px-4 bg-secondary text-secondary-foreground rounded-md" on:click={() => { if (checklistText.trim()) checklist = [...checklist, checklistText.trim()]; checklistText = ''; }}>Add</button></div>
  {:else if active === ItemType.CONTACT}<div class="grid grid-cols-2 gap-4"><label class="text-sm">First name<input bind:value={firstName} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label><label class="text-sm">Last name<input bind:value={lastName} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label></div>{#each [{label:'Phone', key:'phone'}, {label:'Email', key:'email'}, {label:'Organization', key:'organization'}, {label:'Address', key:'address'}] as field}<label class="block text-sm">{field.label}<input value={field.key === 'phone' ? phone : field.key === 'email' ? email : field.key === 'organization' ? organization : address} on:input={(e) => { const v = (e.currentTarget as HTMLInputElement).value; if (field.key === 'phone') phone = v; else if (field.key === 'email') email = v; else if (field.key === 'organization') organization = v; else address = v; }} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label>{/each}
  {:else if active === ItemType.LOCATION}<div class="grid grid-cols-2 gap-4"><label class="text-sm">Latitude<input type="number" step="any" bind:value={latitude} required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label><label class="text-sm">Longitude<input type="number" step="any" bind:value={longitude} required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label></div><button type="button" on:click={locate} class="px-4 py-2 bg-secondary text-secondary-foreground rounded-md">Use My Current Location</button><label class="block text-sm">Address or description<input bind:value={address} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label>
  {:else if active === ItemType.EMAIL}<label class="block text-sm">To<input type="email" bind:value={to} required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label><label class="block text-sm">Subject<input bind:value={subject} required class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label><label class="block text-sm">Body<textarea bind:value={body} rows="5" class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"></textarea></label>
  {:else if active === ItemType.DRAWING}<p class="text-sm text-muted-foreground">Draw with your mouse or finger.</p><canvas bind:this={canvas} width="400" height="300" aria-label="Drawing canvas" on:pointerdown={(e) => draw(e, true)} on:pointermove={(e) => draw(e)} on:pointerup={() => drawing = false} on:pointercancel={() => drawing = false} class="bg-white border border-border rounded-md max-w-full touch-none"></canvas><button type="button" on:click={() => canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)} class="px-3 py-2 bg-muted rounded-md">Clear</button>
  {:else if active === ItemType.AUDIO}<div class="p-6 bg-muted rounded-lg text-center">{#if recording}<p>Recording... {duration}s</p><button type="button" on:click={stopMedia} class="mt-2 px-4 py-2 bg-accent rounded-md">Stop</button>{:else if audioBlob}<audio src={audioUrl} controls class="w-full"></audio><button type="button" on:click={() => {audioBlob = null; if (audioUrl) URL.revokeObjectURL(audioUrl); audioUrl = '';}} class="mt-2 text-sm">Record again</button>{:else}<button type="button" on:click={startRecording} class="px-4 py-2 bg-red-600 text-white rounded-md">Start Recording</button>{/if}</div><label class="block text-sm">Title (optional)<input bind:value={title} class="mt-1 w-full p-2 bg-transparent border border-input rounded-md"/></label>{/if}
  {#if message}<p role="status" class="text-sm text-destructive">{message}</p>{/if}<div class="flex justify-end gap-2"><button type="button" on:click={reset} class="px-4 py-2 text-sm bg-muted rounded-md">Cancel</button><button type="submit" disabled={busy || recording} class="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md disabled:opacity-50">Add Item</button></div>
</form>{/if}</div>
