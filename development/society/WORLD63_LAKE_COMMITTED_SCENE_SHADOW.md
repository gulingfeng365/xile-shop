# R139: private scene shadow handoff, not a live hook
 
Do not implement a second scene/foot/D1 validator; the already-exercised 0d/c4b/d0/b436 pieces cover those independently. The missing facility is a real native game-action writer and an atomic committed notification. This file only places the handoff; no mounted API, logs, table, production writes or new release test.
 
## Exact source touchpoints
 
- **Not an entry:** R139's bundled `city2d.js steer` and `lakeReturnPoint` and worker `As`/`V7` are local UI/presence/effort, not a trusted movement writer. Do not insert here. Native owner creation, authority/actor scope and a fenced store are additional prerequisites in the R139 audit.
- **Actual hook after future atomic commit success:** mirror only from the Private World owner actor that has committed the actual step, actionId and fence. In the isolated analogue, the motion row is prepared immediately before `latest=Object.freeze` [0d producer L94](https://github.com/gulingfeng365/xile-shop/blob/0d5e3a189a087338c24cd1d73dd6062a5f0f700a/development/society/world63-lake-committed-path-producer.mjs#L94), but this is **not yet safe** to announce by itself. The exact d0 prepared-statement CAS for terminal endpoint begins [L74](https://github.com/gulingfeng365/xile-shop/blob/d0e6c55b4163febc7bc6a52149d852ff2dd7bd2b/development/society/world63-lake-durable-d1.mjs#L74); use an equivalent native atomic action+frame commit, not this isolated endpoint-only row as a receipt. Do not trigger on socket close, frontend side read, or frame paint.
- **Native current scene read:** use one already committed local scene native authority [15fb L39](https://github.com/gulingfeng365/xile-shop/blob/15fb5207f7d568708ac3a0c47b00f41cd587fb7e/development/society/world63-isolated-motion-scene.mjs#L39) and [L108](https://github.com/gulingfeng365/xile-shop/blob/15fb5207f7d568708ac3a0c47b00f41cd587fb7e/development/society/world63-isolated-motion-scene.mjs#L108). The isolated [c4b coverage helper L71](https://github.com/gulingfeng365/xile-shop/blob/c4b848f1084baa78716819c1d83b352074143d6e/development/society/world63-lake-scene-operations.mjs#L71) matches exact native control/scene/blocker revisions, current settled foot, role/session/epoch, independent clocks and full coverage; missing surface hull or changed scope returns null.
- **Visibility fence only:** [b436 L15–33](https://github.com/gulingfeng365/xile-shop/blob/b4369313feed637ee79c6662f28a904c066b4dc3/development/society/world63-lake-action-readiness.mjs#L15-L33) rechecks private current authority after one atomic evidence read. No owner role, training state, rescue outcome, delay, damage or storage write granted by `ready`. No x/y, cookies, account IDs, or client events are logged by the shadow. Non-persisted aggregate status can inform the owner of the next verification step.
 
## Composable module sketch using the audited APIs
 
`notice` must be produced by that native private commit callback, not by request JSON. `readNativeHead` returns the b436 scope and trusted processed epoch/world clock fields required by c4b. `readCommittedActionFrame` returns one exact admitted receipt+frame from its native transaction, including a *private* authoritative settled foot and `processedWorldMs`. Keep producer-local motion sequence separate from the native scene frame revision. The window is bounded and derived from the observed map tile, not from a client's chosen rectangle. No official provider exists to supply these callbacks today. The bridge remains configured only for isolated sandbox. A future operator must explicitly authorize any new native World-owner service, state schema, bindings or enablement; use dedicated role fixtures, no shared or privileged account elevation.
 
```js
import {isolatedLakeActionReadiness,isolatedLakeActionReadinessPolicy} from './world63-lake-action-readiness.mjs';
import {isolatedLakeSceneCoverage} from './world63-lake-scene-operations.mjs';

export function composeIsolatedLakeShadow({
 enabled=false,env,owner,readNativeHead,readCommittedActionFrame,localScene,lakeWindowFor,
}={}){
 const off=()=>({ready:false,reason:'not-mounted',maySettle:false});
 if(enabled!==true||env?.SOCIETY!=='sandbox'||env.WORLD63_DUAL_PHASE!=='isolated-v1'||
    env.WORLD63_LAKE_DURABLE!=='isolated-v1'||!owner||typeof owner!=='object'||
    typeof readNativeHead!=='function'||typeof readCommittedActionFrame!=='function'||
    typeof localScene?.read!=='function'||typeof lakeWindowFor!=='function')return async()=>off();
 const cover=isolatedLakeSceneCoverage({owner,readHead:()=>readNativeHead(owner),localScene});
 return async (caller,notice)=>{
  if(caller!==owner||notice?.kind!=='native-committed-game-action'||
     typeof notice.commitId!=='string'||typeof notice.actionId!=='string')return off();
  const {actionId,commitId}=notice;
  const inspect=isolatedLakeActionReadiness({
   policy:isolatedLakeActionReadinessPolicy,enabled:true,env,owner,readAuthority:readNativeHead,
   readAtomicActionFrame:async (cap,pin)=>{
    const row=await readCommittedActionFrame(cap,pin,commitId);
    if(row?.commitId!==commitId||row.actionId!==actionId||row.room!=='street'||
       row.locomotion!=='foot'||row.sceneFrameRevision!==pin.frameRevision||
       row.controlRevision!==pin.controlRevision||row.blockerRevision!==pin.blockerRevision||
       !Number.isSafeInteger(row.processedWorldMs))return null;
    const foot=row.settledFoot;
    const window=lakeWindowFor(foot); // original game-map scope; never from the notice
    if(!window||!await cover({...pin,processedWorldMs:row.processedWorldMs},window,foot))return null;
    return row;
   },
  });
  return inspect(owner); // status only
 };
}
```
 
Withdrawal: switch the isolated hook off; no reads, enqueueing, or substitute timer. Fencing is owned by the real runtime and not this shadow. Preserve previous confirmed map/auxiliary return and R139 certificate visibility. Keep last committed action evidence unchanged for audit. Existing c4b/d0 and b436 tests were not rerun.
