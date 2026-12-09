import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';

const target = document.getElementById('root');
if (!target) throw new Error('Could not find root element');
mount(App, { target });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/service-worker.js'); });
}
