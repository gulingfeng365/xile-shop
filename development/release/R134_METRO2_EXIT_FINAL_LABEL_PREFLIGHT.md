# R134 Metro 2 exit label: exact single-asset preflight

This is a release **preflight**, not a deployment or a full Worker build.
The release base is R134 (Worker SHA-256
`7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492`).
The source change is only `acef5e0e86d3832a48b67004a61dc3efc1427d34`.
Keep it separate from the general route-cancel/preview changes.

On the actual extracted `/city2d.js` (358366 bytes), all three forward
locators were unique. Applying only those hunks produced 358564 bytes.
All inverse locators were unique and reconstructed the exact original.
`node --check --input-type=module` passed on the resulting real map asset.
The original compressed map entry was also inspected; its recorded base64
value decompresses byte-for-byte to the same official map asset.

| Evidence | SHA-256 |
| --- | --- |
| Actual R134 map, extracted | `a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856` |
| Expected exact replacement map | `d0a4651fcf6bb3e9454362417378ec20526697bb11ac8914e002d43369363f4d` |
| Actual original compressed entry (base64 bytes, not the map) | `445c5fcf3cfc42e8013fd037d0b0844c7910b386e09c656f520fcb6b55f0dda3` |

Asset-only preflight, no output unless explicitly requested:

```sh
python3 tools/pack-r134-metro2-exit-final-label.py /path/to/extracted/city2d.js \
  development/release/r134-metro2-exit-final-label-hunks.json --asset-only
```

Once the pinned full original Worker is available, omit `--asset-only`
and pass the Worker file. This additionally checks that the compressed
locator occurs once, all bytes outside it are unchanged, the whole Worker
is syntactically valid, and replacing the entry with the original
compressed bytes reconstructs the Worker exactly. A mismatched package
fails closed (tested by passing the real extracted map in full-Worker mode).
No complete Worker was available for this second check, so there is no
candidate Worker SHA or authorization to send this to production. Keep
the entire original Worker as the rollback artifact.

Player-facing acceptance when authorized: in the existing Metro 2
银杏路→喜乐市政厅 journey with 喜乐城市政厅 as the distinct real Finder
destination, the city hall metro station exit is not completion.
Expect “继续前往目的地” outdoors at the station before the final target,
and the existing completion message only at the actual destination.
This pass did not perform the walk, payment, end-to-end ride, location
writes, repaint, deployment, or browser acceptance.
