# v924 reviewed parking handoff candidate (scope unchanged)

Base deployed version a2428b2d-566d-4938-b6f5-d94227b737d4, integration source fd2149198b2da9c2b6d6c1ec0187794608c0a991. This candidate does not deploy, change data or grant parking/role/asset permissions. The original `_xlRegisteredParkingCAS`, original title and parking fences, and its same-transaction region/presence checks remain unchanged. In the final packed worker, the private existing map-owner provider and the normal registered-parking owner import the same shared module; a private departure/arrival marker is written only under the original reviewed authorized scope. No second charge or native transaction, no synthetic formal owner.

## Exact artifact composition

Run the exported `composeV924ReviewedParking(modules, shared)` from `tools/world63-v924-reviewed-parking-compose.mjs` against the **actual approved** 69 text modules of the current Cloudflare multipart version; the shared argument is the complete text of `tools/world63-reviewed-park-handoff.mjs`. Refuses wrong original worker/parking/map/entry hashes; 14 local server + 14 ordered frontend anchors, with inverse restoration and gzip round-trip. See full 70 module manifest. 65 original modules unmodified. This compose performs no upload, deployment, or network operation.

The candidate includes 14 front-end anchors in the exact current asset texts. It first flushes the reviewed map position before pickup; during native park confirmation, freezes ordinary car update/navigation/auto-trips until a legitimate same-owner side-door arrives. An ambiguous handoff is verified with a read, not repeated; after a committed native park the retry first reads native state and does not re-park. On cold startup, only a verified original pending marker can authorize the map step. Existing native permit, vehicle title, and unrelated transit remain intact.

## Real tests performed

1. Original #1710 exact source commit `7af4374e87bf94fa9ae0bae2788accc0f76e433d` in isolated separate source checkout, full original nationwide scene and signed map files. `CITY_NATIONAL=1 node --test tools/xl32-reviewed-map-registered-parking.test.mjs tools/xl32-registered-parking-secure.test.mjs`: baseline 3/3. Then replaced **only** original isolated source bridge with wrapper below and exact shared candidate module from this branch, reran same actual SQLite original Worker tests: 3/3, 5.48s. The fixture uses synthetic local accounts and real signed map source (district Git blob cbc9c02ff8d2277e121fac2c047f41e82fa23de3). Parked vehicle (7895425,8349728), lawful side door (7895425,8349693), zero fee, same title and balance, wrong-account/generation/scope and late receipt rejected; old receipt cannot be repeated or reused after later foot step.
2. `node --test tools/world63-v924-reviewed-parking-frontend.test.mjs`: 6/6. Reads exact v924 Git blobs or `V924_SITE_DIR` containing these exact blobs, verifies their Git object IDs, applies same patch in memory, reverses all 14; exercised real candidate functions with controlled transport responses (not live website). Legitimate map side-door, one native park, lost-handoff read recovery, no movement/parking repeat while awaiting, rejection of wrong/concurrent/missing receipt. `node --check` on both patched source files passed.
3. Exact actual packed map runtime from v924, hash 1a6383f0…; applied same server edits plus import to yield hash 6c580f60… (matches manifest). `node --check` and module import passed. Actual Workerd 2026-12-25 loaded the exact packed map module and exact shared helper eeb1885d…: 3/3 through existing map host unauthenticated 401 and no database access, inactive 404 and delegated prior health 200, bad identity no owner/SQL or arrival. Run `workerd test test.capnp` in isolated temporary directory containing exact composed map runtime, exact shared helper, test fixture copied to `test.mjs` and capnp copied to `test.capnp`, plus `bundle.mjs` exporting the existing v924 public signed map bundle metadata and its published bundle/release digests (51d012f3… / cb9a6406…). No real binding or credentials; tests use synthetic mock prior/DB/clock with no network. Full 70 module main Worker isolated execution **not** claimed; final zero-traffic candidate publication and official authorized-QA parking journey remain the integration owner's acceptance responsibilities.

## Source compatibility wrapper (isolated #1710 only)

Place shared module at `development/map-versioning/rebuild/official/world63-reviewed-park-handoff.mjs` and in a **separate isolated** checkout only replace `registered-park-handoff.mjs` with:

```js
import {readReviewedMapParkingFoot as read} from './world63-reviewed-park-handoff.mjs';
import {combineStaticMotionFences,staticMotionContextFence} from '../../../society/world63-static-motion-release-adapter.mjs';
export {installRegisteredParkMap,reviewedMapFootSource,stagedParkingMapWitness,originalParkStillCurrent,readParkMapArrival} from './world63-reviewed-park-handoff.mjs';
export function readReviewedMapParkingFoot(env,user,command,person,clock,nativeContext) {
  return read(env,user,command,person,clock,nativeContext,{combineParkingFences:combineStaticMotionFences,parkingContextFence:staticMotionContextFence});
}
```

The new release label may change with the integrated artifact. Both map release references must agree; shared stamp is tied to original scope, pin, elapsed motion, receipt and actor generation, not a hard-coded prior release label. Do not alter the original pin, scope or clock.

No production data or deployment was touched.
