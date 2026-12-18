# W0 + three ordinary building doors: release recovery checkpoint

This is build/recovery documentation and tooling only. No sign-in, deployment, migration, saved-game write, or asset ownership change.

## Pinned source

- Official R118: `a37cbdb4bc2c44e43a20cd744e84c0f282ab1d93` (raw Worker `58d6f3481727ea8cf3fbaa8bc9852f09b616bf624e5845d9bd2cabaa3e213208`).
- W0 with the new-Canvas-gesture guard: `5b9e6ccdd3d5336b221873f14a88352041e5226a`. Do **not** use `9da5564`; that intermediate W0 can let an old held result touch become a map pick.
- Three-door source: `086509578c94e4dbcd221d3908649e26e6355e94`, tree `5a7a8c056668be11b950442812d2facb843070b0`. This is the source to ship after normal approval, not the documentation checkpoint commit.
- Seven changed source paths: one builder allowlist, five existing map assets, one new frontage helper. No change to housing/CSP/leases, backpacks, financial records, D1 schema, server bindings, or the deployment router. No new buildings, routes, or property rights.

## Rebuild without any prior Worker file

Fetch the checkpoint branch from the repository. It includes the exact builder correction from `0960c03fcc5c8d8e39b5d802877604056a63a6e4` as a small portable patch. The correction is required because Finder added a second header: the old builder aborts when it counts both. The script applies that single builder hunk to each disposable worktree only. From that checkout use Python 3, Node 24 and trusted local esbuild **0.25.5**:

```sh
ESBUILD_BIN=/absolute/path/to/esbuild sh tools/release-checkpoints/w63-three-frontage/rebuild.sh /absolute/new/output
```

The script builds both Git commits with the repository's canonical `tools/build-world63-cutover.sh` and namespace/63-city settings. It verifies the W0 gesture guard, expected six normalized asset hashes, the 134→135 asset count, unchanged executable wrapper after masking only those assets, and probes the actual local Worker fetch route. It does not rereun the already-passed map geometry/three doors or launch a browser. A different source-build SHA is not automatically a historical-byte match; release owners must compare the manifest before using a historical checksum. The Git-only bootstrap path has static/syntax checks here; the direct exact-Worker repack and route checks below were executed.

## Exact published-ancestor byte recovery (optional)

If a release custodian already has verified raw R118 and W0 Workers, put gzip copies at the two input paths; `pack.py` validates the **decompressed** fingerprints regardless of outer gzip header. Use detached exact W0 and three-door Git worktrees as `BASE_SOURCE` and `THREE_SOURCE`.

```sh
python3 tools/release-checkpoints/w63-three-frontage/pack.py "$BASE_SOURCE" "$THREE_SOURCE" /absolute/official-R118.mjs.gz /absolute/verified-W0.mjs.gz /absolute/new/output
node tools/release-checkpoints/w63-three-frontage/probe.mjs /absolute/verified-W0.mjs /absolute/new/output/candidate.mjs /absolute/new/output
```

Exact repack result: raw Worker SHA-256 `21765147f5164c6fa1f46de5ad1c61a94707566c34c2cddd1f48bf2641ca38df`, deterministic gzip SHA-256 `88bb0392e5a5216b3433457a43f1b97001851874c682936b05b7d78564508e58`. Removing just the placed helper and restoring just the five original asset strings yielded exact W0 raw `250aff945d9a2f118068685f110e0f9a4897be6a54df590cf8fb996a5ac6d019`, and restoring W0's single altered asset yielded exact R118.

Executed probe: helper GET/HEAD 200, POST 405, absent from baseline or disabled rollout 404; all six changed route assets match the expected normalized bytes. Anonymous open-world and home-build remain 401, BUILD CSS/model/interior and backpack assets remain byte-identical, and unknown asset is still 404. No external network, account, D1, or world-clock access. These checks are not signed-in website acceptance.
