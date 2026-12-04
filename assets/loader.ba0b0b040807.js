(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const panel = $('loading-panel');
  const message = $('loading-message');
  const progress = $('loading-progress');
  const retry = $('retry-load');
  const controls = [...document.querySelectorAll('button, select, input')].filter(el => el !== retry);
  const scriptCache = new Map();
  const dataCache = new Map();
  let initializing = false;
  let running = false;
  window.viewerAssets = {};

  function script(url) {
    if (!scriptCache.has(url)) {
      scriptCache.set(url, new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = url;
        el.onload = resolve;
        el.onerror = () => { scriptCache.delete(url); el.remove(); reject(new Error('Could not load viewer code.')); };
        document.head.appendChild(el);
      }));
    }
    return scriptCache.get(url);
  }

  async function download(asset, signal, update) {
    if (dataCache.has(asset.id)) { update(asset.size); return dataCache.get(asset.id); }
    if (asset.chunks) {
      const bytes = new Uint8Array(asset.size);
      let offset = 0;
      for (const part of asset.chunks) {
        const item = { ...part, id: part.url };
        const buffer = await download(item, signal, count => update(offset + count));
        bytes.set(buffer, offset);
        offset += buffer.length;
      }
      if (offset !== bytes.length) throw new Error('Incomplete 3D mesh.');
      for (const part of asset.chunks) dataCache.delete(part.url);
      dataCache.set(asset.id, bytes);
      return bytes;
    }
    // An idle timeout catches stalled connections without limiting slow but active downloads.
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort, {once:true});
    if (signal.aborted) controller.abort();
    let timer;
    const heartbeat = () => { clearTimeout(timer); timer = setTimeout(abort, 120000); };
    heartbeat();
    try {
      const response = await fetch(asset.url, {signal:controller.signal});
      if (!response.ok) throw new Error('Download failed (HTTP ' + response.status + ').');
      const reader = response.body.getReader();
      const chunks = [];
      let size = 0;
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        heartbeat(); chunks.push(value); size += value.byteLength; update(size);
      }
      if (size !== asset.size) throw new Error('Model download is incomplete.');
      const result = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
      dataCache.set(asset.id, result);
      return result;
    } finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
  }

  async function load() {
    if (running) return;
    running = true;
    const controller = new AbortController();
    controls.forEach(el => { el.disabled = true; });
    retry.hidden = true;
    $('loading-title').textContent = 'Loading 3D model';
    message.textContent = 'Preparing download…';
    progress.hidden = false;
    progress.value = 0;
    $('stage').setAttribute('aria-busy', 'true');
    try {
      const manifestResponse = await fetch('./assets/manifest.69dc5e6e2a6b.json', {signal:AbortSignal.timeout(30000)});
      if (!manifestResponse.ok) throw new Error('Could not load the model manifest.');
      const manifest = await manifestResponse.json();
      const total = manifest.data.reduce((sum, item) => sum + item.size, 0);
      const loaded = new Map();
      function update(asset, bytes) {
        loaded.set(asset.id, bytes);
        const count = [...loaded.values()].reduce((a, b) => a + b, 0);
        progress.value = Math.min(100, count / total * 100);
        message.textContent = 'Downloading model: ' + (count / 1e6).toFixed(1) + ' / ' + (total / 1e6).toFixed(1) + ' MB (' + Math.floor(progress.value) + '%)';
      }
      await Promise.all([
        (async () => { for (const url of manifest.scripts) await script(url); })(),
        ...manifest.data.map(async asset => {
          const bytes = await download(asset, controller.signal, count => update(asset, count));
          window.viewerAssets[asset.id] = bytes;
        })
      ]);
      message.textContent = 'Preparing 3D geometry…';
      // Paint the status before starting CPU-heavy decompression and mesh creation.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      for (const asset of manifest.data) {
        if (!asset.binary) {
          $(asset.id).textContent = new TextDecoder().decode(window.ViewLib.gunzipSync(window.viewerAssets[asset.id]));
        }
      }
      if (!window.startViewer) throw new Error('Viewer code did not initialize.');
      initializing = true;
      window.startViewer();
      if ($('viewport').dataset.ready !== 'true') throw new Error('Model did not initialize.');
      panel.hidden = true;
      controls.forEach(el => { el.disabled = false; });
      // Geometry has its own buffers now; release compressed download copies.
      dataCache.clear();
      window.viewerAssets = {};
    } catch (error) {
      controller.abort();
      console.error('Viewer loading failed:', error);
      $('loading-title').textContent = 'The model could not load';
      message.textContent = initializing
        ? 'Could not initialize 3D graphics. Try reloading, or use a browser with WebGL 2 and hardware acceleration enabled.'
        : 'The download failed or the connection stalled. Check your connection and retry.';
      progress.hidden = true;
      retry.hidden = false;
      retry.textContent = initializing ? 'Reload viewer' : 'Retry download';
    } finally {
      $('stage').setAttribute('aria-busy', 'false');
      running = false;
    }
  }
  retry.addEventListener('click', () => initializing ? location.reload() : load());
  load();
})();
