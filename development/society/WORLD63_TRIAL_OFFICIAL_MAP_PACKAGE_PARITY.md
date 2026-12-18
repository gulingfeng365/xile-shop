# #29: Trial and official 2D map package comparison

This is a source/package checkpoint only. It does not authorize a change, an account check, or a deployment.

| Snapshot | Exact Git commit | Builder | Entries in the embedded asset manifest |
| --- | --- | --- | ---: |
| Historical playable fixture | `377c1c679af6a03c520d91ae7fe0462331c2c09e` | `--world63-play-fixture` | 88 |
| Official R111a source | `12f46b8fee0e8efb23a3e2caf60d9fac593530f6` | `--world63-owner-rollout` | 134 |

The official snapshot was independently esbuild-bundled with the repository cutover script and produced Worker SHA-256 `bcb0422ce25ecdc3312fd7b06b389462abe4bb73f4967ed2c86167c342bbfc00`, matching the release receipt. The asset comparison below doesn't use a live browser, account, or database.

## Reproduce using exact source directories

Use separate source directories, `trial/` and `official/`, for the two commits above, including `site/` and `tools/` from each. Run from their parent directory (or substitute full paths). The historical fixture server is not started.

```sh
python3 - trial official <<'PY'
import base64, gzip, json, pathlib, re, subprocess, sys

def manifest(directory, flag):
    out = subprocess.check_output(
        ['python3', 'tools/build-city2d-worker.py', flag],
        cwd=directory, text=True
    )
    line = next(s for s in out.splitlines() if s.startswith('const files = '))
    return {k: gzip.decompress(base64.b64decode(v))
            for k, v in json.loads(line.removeprefix('const files = ')[:-1]).items()}

trial = manifest(pathlib.Path(sys.argv[1]), '--world63-play-fixture')
official = manifest(pathlib.Path(sys.argv[2]), '--world63-owner-rollout')
assert (len(trial), len(official)) == (88, 134)
trial_only = sorted(trial.keys() - official.keys())
assert trial_only == [
    '/city2d-world-transit-client.js',
    '/city2d-world-transit-panel.html',
    '/city2d-world-transit-style.css',
]
print('trial-only:', trial_only)
retained = ['/city2d-art.js', '/city2d-orbit.js', '/city2d-perspective.js',
            '/city2d-geometry.js', '/city2d-roam.js', '/city2d-pocket.js',
            '/city2d-armory.js', '/city2d-armory-art.js', '/city2d-armory-ui.js']
for path in retained:
    assert path in trial and path in official, path
def ids(html):
    return set(re.findall(rb'\bid="([^"]+)"', html))
removed = sorted(ids(trial['/open-world.html']) - ids(official['/open-world.html']))
assert removed == [b'airportLink', b'worldTransitDialog', b'worldTransitFrame', b'worldTransitOpen']
print('removed shell IDs:', removed)
PY
```

## Interpreting the diff

- **Intentional removals.** The only three trial-only packaged files implement the old four-stop timetable display. Its launcher, dialog and iframe were removed. The trial's `去机场` shortcut (`airportLink`, trial `site/open-world.html:9`, handler at `site/city2d.js:2751`) is also absent. This is not the removal of all playable aviation or an instruction to restore one-click airport travel.
- **Camera and indoors retained.** Both packages include the Canvas 2D orbit and first-person modules. The 16-step rotation and explicit first-person button remain in both HTML shells. Official `site/city2d.js:523–649` distinguishes native fullscreen from fallback in-page immersion; the fallback does not unlock first-person. The old fixture also required native fullscreen (`site/city2d.js:418–442`). Ordinary lobbies, shops, upper floors, stairs and tower lifts still resolve through the official `elevator` / `enterFloor` code (`site/city2d.js:3130,3250–3315`). The BUILD apartment editor is a later official addition with a separate lease/root check, not recovered trial behavior.
- **Equipment surface changed.** The standalone equipment button is suppressed for the official owner player (`site/city2d.js:6228`, `site/city2d-armory-ui.js:234`); the official backpack shows carried and issued/found equipment (`site/city2d-pocket.js:348–399,503–509`). The three armory UI/art modules remain packaged. Actual visibility and issuing/equipping depend on an authenticated official character, actual entitlements and current write state. Paused players can see existing possessions, but not issue/equip through that flow.
- **Out of scope:** separate 3D-model/experimental map branches are not part of the 2D migration. Do not confuse Canvas-projected first-person with that separate renderer. The trial's loopback-only synthetic login, money and fixtures are not missing production functions and must not be ported as player entitlements. This evidence verifies source and asset inclusion, not an actual Android fullscreen session, arbitrary interiors, or item-by-item player workflow. The previously authorized three-door candidate is a separate release and is not included in the R111a measurements.
