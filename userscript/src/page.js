// Entry point for the standalone page (no userscript needed).
import { App } from './app.js';
import { useLocalModels } from './models.js';
import roster from '../page/roster.json';

// File names are plain numbers because some hosts dislike spaces and brackets.
useLocalModels((name) => `models/${roster.indexOf(name)}.glb`);

const downloads = window.claude?.use ? window.claude.use('downloads') : null;

async function saveFile(filename, data) {
  const api = await downloads;
  if (api) { await api.save({ filename, data }); return; }
  if (window.claude) throw new Error('saving isn\'t available in this view');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

try {
  new App(() => {}, { roster, saveFile });
  document.getElementById('intro').remove();
} catch (e) {
  console.error(e);
  document.getElementById('intro').textContent = 'This browser can\'t show 3D (WebGL is off or unavailable).';
}
