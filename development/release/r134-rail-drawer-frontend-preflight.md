# R134 exact-package preflight: rail drawer only

Run `python tools/preflight-r134-rail-drawer-assets.py path/to/original-r134-worker.mjs`.
The validator follows the established exact-package gzip/base64 asset
replacement convention and hard-pins the original live Worker SHA-256.
It only assembles and reverses changes in memory: no package export,
filesystem writes, remote service calls or deployment.

On the pinned R134 package `7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`,
the two frontend assets passed native node syntax and the entry set
differed only by:

- `/city2d.js`: `58a839997f546f72cfc65080a43e86c8eaa94c39baef483a9bccc6b9f871d62f`
- `/city2d-rail-purchase-panel.js` (new):
  `174b799d5b9ea2791cd68d90224c7954dd6d4f3a85affb49c574c209b0235046`

Every other packed asset remained byte-identical. Removing the new entry
and reversing the changed existing compressed entry recovered the full
original Worker byte-for-byte. The original `modal.close();plan(row.id)`
station walk action was preserved. The embedded server runtime (and
therefore its original zero-fee POST) was not modified.

**Not a releasable combined Worker.** The active Worker source is bundled
and transformed: the source-level official GET insertion anchor did not
match the active shape, and the original runtime has no rail preview GET.
The available checkout/toolchain did not reproduce the complete live
Worker and no supported `workerd` / `wrangler` build was available here.
Distributing frontend assets only would leave the server GET absent;
replacing the live baseline with a Git-only build would not prove
preservation of current live behavior. Keep source integration
`90085103a444670311b079f4b81f6fac682e4d5f` as the independently runnable
candidate, and leave the release slot untouched until its server branch
can be built over the same baseline and a complete diff is verified.
