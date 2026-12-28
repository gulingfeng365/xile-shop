# World63 official artifact preservation (offline review gate)

A clean source build is not necessarily a current formal-world package. The checked-in cutover script bundles a single Worker entry, while the actual reviewed R827 artifact had 37 named code modules and 266 gzip assets. The source generator also conditionally omits opt-in lake/private-motion assets, and may lack separately delivered assets. The preservation gate prevents a new build or patch from silently dropping current released content.

**No deployment or authorization.** The gate compares code bytes locally, emits only names and SHA-256 hashes, and does not access Cloudflare, binding values, credentials, accounts, or production data. It cannot tell whether the parent was actually active or whether the candidate works. The publisher must independently obtain and verify the exact currently active artifact, authorize an intended delta through [#32](https://github.com/gulingfeng365/xile-shop/issues/32), perform necessary tests and confirm the prior version for rollback. A generated diff is not approval. The ordinary project rules still apply.

## Exact artifact inputs

Prepare authorized code-only artifact directories containing `worker.js` plus every separately named Worker module, with the actual gzip assets embedded in the main entry. Do not point at a repository root or a directory containing credentials, deployment metadata, symlinks or production snapshots. The current released names in the module are a conservative floor, and every additional actual parent module and asset is preserved too. Deliberate retirement of a module/asset needs a separate reviewed migration and regression; this guard intentionally forbids deletion.

```sh
# The tests use only synthetic content and the public released names.
node --test tools/world63-artifact-preservation.test.mjs

node tools/world63-artifact-preservation-cli.mjs manifest PARENT_DIR

# Capture this hash-only delta for independent review; do not blindly approve it.
node tools/world63-artifact-preservation-cli.mjs diff PARENT_DIR CANDIDATE_DIR

# Use a separately reviewed copy of that JSON delta.
node tools/world63-artifact-preservation-cli.mjs check PARENT_DIR CANDIDATE_DIR REVIEWED_DIFF.json
```

The portable module can also compare code-only artifact entries already loaded in an approved read-only tool context:
```js
const parent = await inspectWorld63Artifact(parentEntries);
const candidate = await inspectWorld63Artifact(candidateEntries);
const actualDiff = await diffWorld63Artifacts(parent, candidate); // for review, not approval
const result = await reviewWorld63ArtifactPreservation(parent, candidate, reviewedDiff);
```

The manifest hashes every raw named Worker module, every decoded asset and its exact gzip bytes, and the exact Worker runtime outside the one packed asset object. The expected delta must name the parent/candidate manifest pins and every changed/added part with exact prior and candidate hashes. Asset repacking also changes the packed digest; a change to runtime logic is independent of gzip content. Missing/duplicate/malformed inventory, ambiguous packed object, gzip damage, an unreviewed extra change, wrong pin, or any removal fails closed. An unchanged artifact passes the preservation check but does not need deployment.

The R827 verification in the adjacent proof is hash-only and reports the actual current module/asset inventory, successful exact identity, an in-memory single-asset-only synthetic probe, an unreviewed-module rejection, and a simulated one-module rebuild dropping the identified 12 assets. None of the synthetic probes is a release candidate or production modification. The real source build itself was not rerun or replaced by this test.
