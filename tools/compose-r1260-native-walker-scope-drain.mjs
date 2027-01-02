// Source-only exact R1260 native walker continuation. No game startup, API, save or deployment.
import{createHash}from'node:crypto';
import{gzipSync,gunzipSync}from'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const plans=Object.freeze({
  "city2d": {
    "edits": [
      {
        "start": 30115,
        "end": 31450,
        "before": "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1'",
        "after": "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-native-walker-drain-ae78a2c69160'",
        "beforeSHA": "2cbeacf5fb07a677e5413c31d308d85c0953df2f7d7a604421b22bb47640265c",
        "afterSHA": "ddfcd5108367606d376d7761c7c2890c7e291495bc33d774d31e080fbc1e7724"
      },
      {
        "start": 32477,
        "end": 33820,
        "before": "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1&retry=1'",
        "after": "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-native-walker-drain-ae78a2c69160&retry=1'",
        "beforeSHA": "5c494ad9c829e2de4942427e98722c9502800bdb754ebaae97fa5b563e551bb7",
        "afterSHA": "ff1a5215043c529478bef48747df487b93048a4a2a8237281e8c2e91cf77b80d"
      },
      {
        "start": 232069,
        "end": 232137,
        "before": "  const rate=npcFrame&&society?.tradeSnapshot()?.trafficClock?.rate;",
        "after": "// Only the already authenticated same signed street may retain local visual\n  // trips while the separate anonymous owner read scope catches up. This\n  // does not restore a sealed packet, authorize a resident, or start a trip.\n  const nativeFootView=rebuilt?society?.tradeSnapshot():null;\n  const nativeFootScope=rebuilt?.session.scope??null;\n  const nativeFootAuthority=nativeFootScope?reviewedScopeStatus(nativeFootScope,society?.visualReturnScope(),society?.mapScopeReadState?.(),society?.sessionRejected()):'denied';\n  const streetVisualReadDrift=!car&&rebuilt&&!rebuilt.managed&&!reviewedScopeDenied&&['ready','wait'].includes(nativeFootAuthority)&&world63OwnerPlay&&national&&mapEntryPainted&&society?.live()&&!society?.sessionRejected()&&\n   !document.hidden&&!indoor()&&!cab&&!bridgeRide&&!cycleRide&&!roadTrip&&!trainRide&&!passage&&!streetTramRide&&!silverRide&&!coastRide&&\n   nativeFootView?.me&&typeof nativeFootView.me.cid==='string'&&nativeFootView.me.cid&&Number.isSafeInteger(nativeFootView.me.generation)&&nativeFootView.me.generation>0&&!nativeFootView.me.suspended&&nativeFootScope&&society.visualReturnScope()===nativeFootScope&&nativeFootView.visualReturnScope!==nativeFootScope?\n   {scope:nativeFootScope,point:[x,y]}:null;\n  const rate=npcFrame&&society?.tradeSnapshot()?.trafficClock?.rate;",
        "beforeSHA": "b967302a41b148f15440c6f8678bd6e882f29336de96aaa1655b0ce2dbe630c9",
        "afterSHA": "59fc345a0be96f4386ba940b885ee5cb35c7adac2c83109602865ef555ca912d"
      },
      {
        "start": 236797,
        "end": 236896,
        "before": "crowd.push(...rebuilt.walkers(tile,streetPerson,npcFrame,walkingClockScale,streetDriver));continue;",
        "after": "crowd.push(...rebuilt.walkers(tile,streetPerson,npcFrame,walkingClockScale,streetDriver,streetVisualReadDrift));continue;",
        "beforeSHA": "3967fb075e58831db2eac9bbb897293b6b4b04de04b1f1758f4b9bbfc2576dd6",
        "afterSHA": "b751895887b2f79b2f6c906e8d55cba6ac5822e9241a226198151666e91393ee"
      }
    ],
    "sourceSHA": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
    "candidateSHA": "ac0f16059d125f5cf7ee864d2c236a4c758cf50a846024516008de92a27b6184",
    "sourceLen": 915186,
    "candidateLen": 916523
  },
  "game": {
    "edits": [
      {
        "start": 9316,
        "end": 9362,
        "before": "  function attachRoster(people,person,driver){",
        "after": "  function attachRoster(people,person,driver,drainOnly=false){\n    if(drainOnly&&rosterJob){rosterJob.controller.abort();rosterJob=null;}",
        "beforeSHA": "956af3608c5a4611d4338c29f0326ec1a9be5687fcf1e1d6bd963b742a857345",
        "afterSHA": "38168adafb1fecab87f07067ddeeb024bdfe636d94b8f659469580fdd9116521"
      },
      {
        "start": 10592,
        "end": 10683,
        "before": "    if(!rosterJob&&now>=nextRoster&&(!session.locked()||session.localMovementAllowed?.())){",
        "after": "    if(!drainOnly&&!rosterJob&&now>=nextRoster&&(!session.locked()||session.localMovementAllowed?.())){",
        "beforeSHA": "c2c99cd4728e591c0229ca66eb9ce11dc8e3f9e94633efbe0692b5fa1829a5a7",
        "afterSHA": "2b07f3244aec1a041e6215fa6c7931d4081abf12334c277d28f4ddb4e98a2ab7"
      },
      {
        "start": 11480,
        "end": 11537,
        "before": "  function walkers(tile,person,frame,scale,driver=null) {",
        "after": "  function walkers(tile,person,frame,scale,driver=null,visualReadDrift=null) {",
        "beforeSHA": "84ceec1aa06e8ddf5825903ee89bb98245aafb3daa7ac7f53edd7678f0d80024",
        "afterSHA": "2f5ed3e29b98e1d039ce26a7260dcc238c871c9860bd6aba87aa71b67c9cd73c"
      },
      {
        "start": 12328,
        "end": 12567,
        "before": "    const allow=population.ambient()||driver!==null&&population.snapshot().suspended;\n    const s=allow?null:population.snapshot();\n    const admission=allow?'start':s.mode==='live-v1'?(s.suspended?'suspend':s.plans>0?'drain':'off'):'off';",
        "after": "    // The anonymous owner packet may be retired during a background read\n    // scope discrepancy. Existing LOCAL visual trips on the same signed\n    // ground can drain without a packet, new route admission or roster read.\n    // An actor, map, mode, scene or foreground change remains a hard stop.\n    const snapshot=population.snapshot();\n    const driftView=visualReadDrift&&session.map.view(),driftPin=session.pin;\n    const localDrain=!!(visualReadDrift&&driver===null&&binding.mode==='approved'&&snapshot.mode==='live-v1'&&\n      session.scope&&visualReadDrift.scope===session.scope&&!document.hidden&&!inside()&&session.scene()==='street'&&\n      driftView?.pin&&driftPin&&world.pin()&&sameRevision(driftView.pin,driftPin)&&sameRevision(world.pin(),driftPin)&&\n      closeTo(visualReadDrift.point,context.point())&&driftView.districtAt(...visualReadDrift.point));\n    if(visualReadDrift&&!localDrain){sampler?.suspend();return [];}\n    const allow=!localDrain&&(population.ambient()||driver!==null&&snapshot.suspended);\n    const admission=localDrain?'drain':allow?'start':snapshot.mode==='live-v1'?(snapshot.suspended?'suspend':snapshot.plans>0?'drain':'off'):'off';",
        "beforeSHA": "4c5c1c4473a80f000c66b5122cd4f1ff57e3b14d50a136a34712c8c419260a81",
        "afterSHA": "dabc23a0b78d3034a7f9a97f9342118e5d01075751096680a3e2feedbd426a3a"
      },
      {
        "start": 13469,
        "end": 13570,
        "before": "    return attachRoster(sampler.sample(tile,frame?.artMs,frame?.hour,scale,admission),person,driver);",
        "after": "    return attachRoster(sampler.sample(tile,frame?.artMs,frame?.hour,scale,admission),person,driver,localDrain);",
        "beforeSHA": "eac9a5305b4eef8e69d7a2c3a0b9357bd40e59dc6158b7b7ad3801bc69193496",
        "afterSHA": "20995225e66094ba12facca044670942e79b69da56abd584f7df561066417a02"
      }
    ],
    "sourceSHA": "8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7",
    "candidateSHA": "ae78a2c69160985e8b9e67a93f105b6a9cc4fd46b96b8c52d5f22b34c51db218",
    "sourceLen": 59583,
    "candidateLen": 60655
  }
});
export const city2dEdits=plans.city2d.edits,gameEdits=plans.game.edits;
export function composeNativeWalkerScopeDrain(source,kind){const p=plans[kind];if(!p||typeof source!=='string'||source.length!==p.sourceLen||sha(source)!==p.sourceSHA)throw Error('exact original R1260 leaf');let result='',cursor=0,delta=0;const inverse=[];for(const e of p.edits){if(e.start<cursor||source.slice(e.start,e.end)!==e.before||source.indexOf(e.before)!==e.start||source.lastIndexOf(e.before)!==e.start||sha(e.before)!==e.beforeSHA||sha(e.after)!==e.afterSHA)throw Error('exact original anchor');result+=source.slice(cursor,e.start)+e.after;inverse.push({at:e.start+delta,before:e.before,after:e.after});cursor=e.end;delta+=e.after.length-e.before.length;}result+=source.slice(cursor);let restored=result;for(const e of inverse.reverse())restored=restored.slice(0,e.at)+e.before+restored.slice(e.at+e.after.length);if(restored!==source||result.length!==p.candidateLen||sha(result)!==p.candidateSHA)throw Error('exact inverse');return result;}

export const ownerPlan=Object.freeze({
  "originalSHA": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724",
  "originalLen": 2909880,
  "candidateSHA": "80439037e8c4482c28ecc52170726463d954ddfe99d7515458614f186525705d",
  "candidateLen": 2910364,
  "candidateBytes": 2910364,
  "slots": [
    {
      "path": "city2d-rebuild-game.js",
      "kind": "game",
      "start": 1016883,
      "end": 1043619,
      "oldEncodedSHA": "0ccf4bb772f014366c76dab4f4fd38eea1976095b2cab1a39ba7a94feba754f3",
      "newEncodedSHA": "ad674331363c306738903339f96db4a36326f29a3e1d03a20ee07afb0229b8f1"
    },
    {
      "path": "city2d.js",
      "kind": "city2d",
      "start": 1966754,
      "end": 2381490,
      "oldEncodedSHA": "45cdd215f60f6628bbf1c645e568252b16613513d1a8473b8a0e64e07584cb82",
      "newEncodedSHA": "b4910355155d19121644c6b72dd048aff68c62ba471905ab453d9d8709499f2a"
    }
  ]
});

export function composeR1260NativeWalkerScopeDrainEntry(original){
 const p=ownerPlan;if(typeof original!=='string'||original.length!==p.originalLen||sha(original)!==p.originalSHA)throw Error('exact original entry required');
 let result='',cursor=0,delta=0;const inverse=[];
 for(const x of p.slots){
  const before=original.slice(x.start,x.end);if(x.start<cursor||sha(before)!==x.oldEncodedSHA)throw Error('exact original gzip slot required');
  const raw=gunzipSync(Buffer.from(before,'base64')).toString('utf8'),next=composeNativeWalkerScopeDrain(raw,x.kind),after=gzipSync(next,{level:9,mtime:0}).toString('base64');
  if(sha(after)!==x.newEncodedSHA||gunzipSync(Buffer.from(after,'base64')).toString('utf8')!==next)throw Error('exact new gzip slot');
  result+=original.slice(cursor,x.start)+after;inverse.push({at:x.start+delta,before,after});cursor=x.end;delta+=after.length-before.length;
 }
 result+=original.slice(cursor);
 let restored=result;for(const x of inverse.reverse())restored=restored.slice(0,x.at)+x.before+restored.slice(x.at+x.after.length);
 if(restored!==original||result.length!==p.candidateLen||sha(result)!==p.candidateSHA)throw Error('entry inverse');
 return result;
}
