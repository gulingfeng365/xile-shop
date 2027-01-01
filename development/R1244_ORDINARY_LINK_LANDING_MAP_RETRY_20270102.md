# R1244 ordinary link landing map-transport recovery (source candidate only)

## Current authoritative defect

R1244's actual packed modern `city2d-rebuild-session.js` has the earlier paired
position/link CAS receipt recovery (#2032/#2033) and the modern host has automatic
read-only retry. The missing #1524/#1535 formal-bus trial owner and old arrival
window tables are not present in actual R1244 and are not substituted.

The currently active ordinary bus/tram/ferry path can instead fail after the
original ACK really committed: `readLinkLandingReceipt` has verified the original
outside endpoint, empty link owner, and both incremented sequences, but
`restore` awaits `world.ensure` for its immutable signed landing tiles. A transport
failure in that map fetch (including body interruption or the 30 s runtime
map timeout) is propagated by the exact live map reader. The old catch only
recognizes failures from the owner GET, not from the map restore. It loses or
retires the exact pending candidate and requests a manual reconnect, despite
a verified committed trip.

The patch wraps the restore **only after verification of the original receipt**.
For an ordinary non-cancelled bus/tram/ferry visit with its original receipt,
the existing tagged temporary map transport failures or 429/500 responses
retain the existing OrdinaryLandingPending state; the existing host retry
re-reads the exact dual-CAS owner and signed endpoint. Neither branch replays an
ACK, issues fares/receipts, invents a trip or moves to a guessed position.
Map digest/length/revision errors, invalid data, historical-location notices,
401/403 and other business owner changes remain fail-closed. The existing
foreground identity and same-pin checks are preserved. No changes to the
original map reader, server, formal bus table, clocks, position owner or data.

## Exact source composition and inverse

The tool accepts exact UTF-8 public assets only, checks SHA-256 before any
transformation, enforces unique anchors and full post-hash and inverse bytes.
The actual current R1244 packed original values (selected by SHA, not
duplicate path order) and independent candidate values:

| asset | original SHA-256 | candidate SHA-256 |
| --- | --- | --- |
| city2d-rebuild-session.js | bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570 | 11c2c27af4b9287f4ac0c84d355c460b3e7291a5d60c92c3d978047edd3bd019 |
| city2d-rebuild-game.js | 07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55 | 74276f1141e49e97ff460793c6c2b627a756a0b77eb431fee56ef2085b026cbf |
| city2d.js | a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a | b285ceda01da3c194d51aec00aefcdecdecca5a348695c3ec2542c71300db586 |
| open-world.html | ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4 | f4ea714c2fb67075513a68ffb14397a6b9c1f39ffbbdebfbe820f18659104ae2 |

CF read-only actual public asset source examination verified four unique exact
original variants and four exact UTF-8 inverses. ESM syntax checks of the
composer, patched session and actual patched rebuild-game source passed.
No game was launched and no gameplay acceptance is claimed.

`city2d.js` contains two same versioned rebuild-game imports (initial and
single retry); both must advance. Its HTML entry must also advance. The
separate shared-edge export provides exact text pairs for the unified
integrator, who must check the one exact original host and compose/invert the
combined host once. If the shared HTML entry already advances in the same
official build, do not stack a second independent old-source SHA transform on
it. No shared host asset or HTML file is changed by this PR.

## Required official QA
- Exact current site version, signed map entry, and a dedicated authorized
  ordinary passenger account; verify one regular bus/tram/ferry ride and
  associated original receipt. No synthetic owner, formal write, new
  migration or old-map trial route is authorized by this candidate.
- For a trip that lands in a different signed map window, observe a temporary
  destination map read failure after the final owner ACK, then restore
  connectivity. The existing automatic retry should recover that same
  original receipt and reached destination. No new ACK or fare, no temporary
  wrong ground/role, no manual reconnect.
- Repeat with delayed owner GET, the normal uninterrupted alight, and
  non-transient authorization/revision/identity conflict: the latter must
  never be converted into a valid landing.
- Record exact version, time, browser/viewport and actual steps completed.
  This source candidate is not official acceptance and must not bypass the
  official release queue.

No official game run, deployment, account/production/data writes, or isolated
runtime was performed for this candidate.
