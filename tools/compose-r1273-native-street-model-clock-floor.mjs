// Source-only exact actual R1273 leaf rebase of merged #2668, no runtime start or upload.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const spans={
  "city2d-rebuild-population.js": [
    [
      "const validTime=t=>Number.isSafeInteger(t)&&t>=0;",
      "const validTime=t=>Number.isSafeInteger(t)&&t>=0;\n// Render-only lower bound from the already authenticated owner packet.\n// Its final recheck clock filtered current plan windows, while scope.worldMs\n// is the earlier same owner observation. Never change the game clock, renew\n// a packet, extrapolate elapsed wall time, or rebind a different epoch.\nexport function streetModelVisualTime(packet,raw,mode,viewerScope,district,pin){\n if(!validTime(raw))return null;\n if(mode!=='live-v1')return raw;\n if(typeof viewerScope!=='string'||!viewerScope||typeof district!=='string'||!district||typeof pin?.manifestDigest!=='string'||packet?.available!==true||packet.mode!==mode||packet.viewerScope!==viewerScope||packet.district!==district||typeof packet.scope?.epochId!=='string'||!packet.scope.epochId||!validTime(packet.scope.epochAt)||\n    !Number.isSafeInteger(packet.scope.topologyRevision)||packet.scope.topologyRevision!==parseInt(pin?.manifestDigest?.slice(0,13),16)||packet.source!=='anonymous-current-street-scene-v1'||packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||\n    !validTime(packet.scope?.worldMs)||!validTime(packet.worldMs)||!validTime(packet.sealAsOfWorldMs)||\n    packet.sealAsOfWorldMs<packet.scope.epochAt||packet.sealAsOfWorldMs>packet.scope.worldMs||packet.scope.worldMs>packet.worldMs)return null;\n try{if(!sameRevision(packet.pin,pin))return null}catch{return null}\n return Math.max(raw,packet.worldMs);\n}"
    ],
    [
      "  try{if(mode==='live-v1'&&last&&packet&&job.mode===mode",
      "  const retryVisual=last&&packet?streetModelVisualTime(packet,last.t,mode,session.scope,last.d,session.pin):null;\n  try{if(mode==='live-v1'&&last&&packet&&job.mode===mode"
    ],
    [
      "    last.d===packet.district&&near(last.p,packet.viewport)&&last.t>=packet.sealAsOfWorldMs&&\n    last.t-packet.sealAsOfWorldMs<=fresh&&now()<until){",
      "    last.d===packet.district&&near(last.p,packet.viewport)&&\n    retryVisual!==null&&retryVisual>=packet.sealAsOfWorldMs&&\n    retryVisual-packet.sealAsOfWorldMs<=fresh&&now()<until){"
    ],
    [
      "   const emptyStillEvaluated=mode==='live-v1'&&screenEvaluated",
      "   const priorVisual=last&&packet?streetModelVisualTime(packet,last.t,mode,session.scope,last.d,session.pin):null;\n   const emptyStillEvaluated=mode==='live-v1'&&screenEvaluated"
    ],
    [
      "    last.t>=packet.sealAsOfWorldMs&&last.t-packet.sealAsOfWorldMs<=fresh&&sameEvaluatedStreetPacket(packet,q);",
      "    priorVisual!==null&&priorVisual>=packet.sealAsOfWorldMs&&\n    priorVisual-packet.sealAsOfWorldMs<=fresh&&sameEvaluatedStreetPacket(packet,q);"
    ],
    [
      "  const nearEdge=mode==='live-v1'&&packet&&stamp<until&&t>=packet.sealAsOfWorldMs&&\n   t-packet.sealAsOfWorldMs<=fresh&&Math.hypot(p[0]-packet.viewport[0],p[1]-packet.viewport[1])>=recenterDistance;",
      "  const visualTime=packet?streetModelVisualTime(packet,t,mode,session.scope,d,session.pin):null;\n  const nearEdge=mode==='live-v1'&&packet&&stamp<until&&visualTime!==null&&visualTime>=packet.sealAsOfWorldMs&&\n   visualTime-packet.sealAsOfWorldMs<=fresh&&Math.hypot(p[0]-packet.viewport[0],p[1]-packet.viewport[1])>=recenterDistance;"
    ],
    [
      "  if(mode==='live-v1'&&t-packet.sealAsOfWorldMs>fresh){\n   packet=null;change('sealed-model-stale');return [];\n  }\n  const result=[];\n  for(const plan of packet.plans){\n   const q=sampleAnonymousCurrentStreetPlan(plan,packet,t);",
      "  if(visualTime===null||mode==='live-v1'&&visualTime-packet.sealAsOfWorldMs>fresh){\n   packet=null;change('sealed-model-stale');return [];\n  }\n  const result=[];\n  for(const plan of packet.plans){\n   const q=sampleAnonymousCurrentStreetPlan(plan,packet,visualTime);"
    ]
  ],
  "city2d-rebuild-game.js": [
    [
      "'./city2d-rebuild-population.js?v=retail-current-model-v1-order-6a11b972e8f1-local-sparse-58fa331f54c0'",
      "'./city2d-rebuild-population.js?v=retail-current-model-v1-order-6a11b972e8f1-local-sparse-58fa331f54c0-r1273-street-owner-clock-v1'"
    ]
  ],
  "city2d.js": [
    [
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1263-wet-mask-43596a8847b5-r1264-guided-metro-default-v1-r1265-fare-unverified-v1-r1267-guided-shortcut-v3-r1268-signed-gate-finder-v2-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1-r1270-verified-dry-deck-underlay-v1'",
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1263-wet-mask-43596a8847b5-r1264-guided-metro-default-v1-r1265-fare-unverified-v1-r1267-guided-shortcut-v3-r1268-signed-gate-finder-v2-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1-r1270-verified-dry-deck-underlay-v1-r1273-street-owner-clock-v1'"
    ],
    [
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1263-wet-mask-43596a8847b5-r1264-guided-metro-default-v1-r1265-fare-unverified-v1-r1267-guided-shortcut-v3-r1268-signed-gate-finder-v2-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1-r1270-verified-dry-deck-underlay-v1&retry=1'",
      "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1263-wet-mask-43596a8847b5-r1264-guided-metro-default-v1-r1265-fare-unverified-v1-r1267-guided-shortcut-v3-r1268-signed-gate-finder-v2-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1-r1270-verified-dry-deck-underlay-v1-r1273-street-owner-clock-v1&retry=1'"
    ]
  ]
};
export const pins=[
  [
    "city2d-rebuild-population.js",
    "58fa331f54c06bbe79e8c91990cc4d6345603b61a5744fa2cb09979872772042",
    "7e378c14131897160325b50d299871dc0e795156685f374efc931e37cae4b23d",
    20597,
    22476
  ],
  [
    "city2d-rebuild-game.js",
    "c1b9a358bd03829583d26af3d1fc8128ce6ca5550fce0c8d884ffeb41beafabb",
    "37f7501a63297df438c877dc2d17fec22168b3d081ce4e92a304064d0b7835bf",
    72417,
    72445
  ],
  [
    "city2d.js",
    "a684d53dce68c7aa9a78f2e9760fedda629c41846de38cc4d2de67f7a2fdb812",
    "ebb8423cca5468b23e5a42abbe9efd7128d448c4263b559fe7b208026da0c10d",
    1001777,
    1001833
  ]
];
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique exact original span required');return s.replace(a,b)};
export function compose(name,raw){const p=pins.find(x=>x[0]===name);if(!p||typeof raw!=='string'||sha(raw)!==p[1]||Buffer.byteLength(raw)!==p[3])throw Error('exact active original required');let out=raw;for(const [a,b]of spans[name])out=one(out,a,b);if(sha(out)!==p[2]||Buffer.byteLength(out)!==p[4]||inverse(name,out)!==raw)throw Error('candidate or inverse mismatch');return out}
export function inverse(name,raw){const p=pins.find(x=>x[0]===name);if(!p||sha(raw)!==p[2])throw Error('exact candidate required');let out=raw;for(const [a,b]of [...spans[name]].reverse())out=one(out,b,a);if(sha(out)!==p[1])throw Error('exact original inverse mismatch');return out}
