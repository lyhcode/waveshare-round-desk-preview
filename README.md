# Waveshare round desk preview

Interactive R39 round display mount viewer, published with GitHub Pages.

The RST / BOOT view opens with the bezel removed. Both bezel styles cover the service ports when installed. The channel section shows each switch and the surrounding housing and bezel.

## Local preview

Run `python3 -m http.server 8765` and open http://localhost:8765/.
Serve over HTTP; opening `index.html` directly as a file does not support asset fetching.

## Loading architecture

The small HTML shell displays a loading card immediately. The loader downloads the
viewer scripts and compressed model assets in parallel, reports byte progress,
and initializes WebGL only after all dependencies are ready. A stalled or failed
download displays a Retry button; successfully downloaded assets are reused.
Controls are enabled after initialization. Graphics failures offer a full reload.

The `.bin` assets contain gzip bytes (not base64). They must be served as binary
files without adding a `Content-Encoding: gzip` header: the viewer decompresses
them itself. JSON model data is also stored as gzip binary. Third-party license
notices are in `THIRD_PARTY_NOTICES.txt`.

Asset filenames contain content hashes. When changing an asset, update its filename,
manifest URL and byte size, then re-hash the manifest and loader and update the HTML
reference. This avoids mixing cached assets from different versions.

## Validation of loading fix

- The model assets match the original embedded data byte-for-byte.
- Desktop: viewer initializes, parts populate, the USB exit, bezel section and part visibility controls render without
  uncaught JavaScript errors.
- Aborting the model download displays the error and Retry button; unblocking and
  retrying successfully initializes the viewer.
