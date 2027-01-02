// Exact R1264 source-only one-shot guided stop default; never wait/board/pay.
import{createHash}from'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const specification={
  "city2d-rebuild-guide.js": {
    "sha": "3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d",
    "spans": [
      [
        "export function createDoorGuide(session,ui) {",
        "// A route suggestion alone is not an admission or a train choice. A fresh\n// direct itinerary must bind the exact original entrance and first ride.\nexport function exactPlannedMetroStop(entry,plannedGate,ride,journey,targetGate){\n  if(!entry||entry.passage||entry.exitId!==plannedGate||!Array.isArray(journey))return null;\n  const first=journey.find(q=>q.kind==='ride'||q.kind==='passage');\n  const enter=journey.find(q=>q.kind==='enter');\n  if(!first||first!==ride||first.kind!=='ride'||!enter||\n    enter.exitId!==entry.exitId||enter.lineId!==entry.lineId||enter.stationId!==entry.stationId||\n    first.lineId!==entry.lineId||first.from!==entry.stationId||\n    typeof first.to!=='string'||!first.to||first.to===first.from||\n    targetGate?.stationId!==first.to||targetGate.lineId!==first.lineId||targetGate.passage)return null;\n  return first.to;\n}\nexport function createDoorGuide(session,ui) {"
      ],
      [
        "  function suggestedStop(p){",
        "  function plannedMetroDefault(g){\n    try{\n    if(!identity()||pending()||!goal()||session.walkOnlyGuide?.()||ride?.kind!=='ride'||typeof ride.to!=='string')return null;\n    const pinned=pinGate(g);\n    if(!pinned||!sameGate(pinned,pinGate(world.gate(pinned.gate))))return null;\n    const to=exactPlannedMetroStop(g,plannedGate,ride,journey,world.gate(ride?.to));\n    if(!to)return null;\n    return Object.freeze({scope:session.scope,life:session.guideLife(),revision:session.pin.revision,\n      manifestDigest:session.pin.manifestDigest,door:goal().id,serial,gate:pinned.gate,\n      station:pinned.station,line:pinned.line,to});\n    }catch{return null}\n  }\n  function plannedMetroDefaultCurrent(token){\n    try{\n      if(!token)return false;\n      const current=plannedMetroDefault(world.gate(token.gate));\n      return !!current&&Object.keys(current).every(k=>current[k]===token[k]);\n    }catch{return false}\n  }\n  function suggestedStop(p){"
      ],
      [
        "goal,gateGoal,gatePending:",
        "goal,plannedMetroDefault,plannedMetroDefaultCurrent,gateGoal,gatePending:"
      ]
    ]
  },
  "city2d-rebuild-game.js": {
    "sha": "494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e",
    "spans": [
      [
        "import {createCrossingGuard,createDoorGuide,createGatePreview,finderDoor,interchange,shoppingFrom,walkLabel} from './city2d-rebuild-guide.js?v=w63owner3-nation296-shop-guide-e6034cdef3e9-walk-failure-22ea0c98c321-sliced-walk-3fdff5a85717-nearest-4eaf39747529-r1262-readonly-scene-route-clock-a-v1';",
        "import {createCrossingGuard,createDoorGuide,createGatePreview,finderDoor,interchange,shoppingFrom,walkLabel} from './city2d-rebuild-guide.js?v=w63owner3-nation296-shop-guide-e6034cdef3e9-walk-failure-22ea0c98c321-sliced-walk-3fdff5a85717-nearest-4eaf39747529-r1262-readonly-scene-route-clock-a-v1-r1264-guided-metro-default-v1';"
      ],
      [
        "function selector(id,label,choose){",
        "// One local, non-payment default selection after a genuine fresh guided\n// entrance. Never restored from storage and never retried or used to wait.\nexport function createGuidedMetroDefault(){\n  let entrance=null,armed=null;\n  const proof=(intent,p)=>{\n    const q=p?.proof;\n    return q?.kind==='enter'&&q.lineId===intent.line&&q.stationId===intent.station&&q.exitId===intent.gate&&\n      q.revision===intent.revision&&q.manifestDigest===intent.manifestDigest&&\n      Number.isFinite(q.startedMs)&&Number.isFinite(q.readyMs)&&q.startedMs>=0&&q.readyMs>q.startedMs&&\n      p.lineId===intent.line&&p.stationId===intent.station;\n  };\n  function cancel(){entrance=null;armed=null}\n  function capture(intent){cancel();return entrance=intent?{intent}:null}\n  function accepted(request,owner,p,seq,current){\n    if(!request||request!==entrance)return false;\n    entrance=null;\n    if(!current||!owner||!Number.isSafeInteger(seq)||seq<1||!['enter','platform'].includes(p?.stage)||\n      !proof(request.intent,p)||p.runId!==null)return false;\n    armed={intent:request.intent,owner,seq,started:p.proof.startedMs,ready:p.proof.readyMs};\n    return true;\n  }\n  function take({owner,p,seq,actions,current,foreground,busy}){\n    if(!armed)return null;\n    const r=armed,i=r.intent;\n    let valid=false;try{valid=current(i)===true}catch{}\n    if(!valid||!foreground||owner!==r.owner||seq!==r.seq||!proof(i,p)||\n      p.proof.startedMs!==r.started||p.proof.readyMs!==r.ready||p.runId!==null||\n      !['enter','platform'].includes(p.stage)){cancel();return null}\n    if(p.stage==='enter')return null;\n    if(p.status!=='platform'||p.blocked){cancel();return null}\n    if(busy)return null;\n    cancel(); // single attempt, including refusal/timeout; user keeps control\n    if(p.toId===i.to)return null;\n    const id='choose:'+i.to;\n    return actions.some(a=>a.id===id&&!a.disabled)?id:null;\n  }\n  return Object.freeze({capture,accepted,take,cancel});\n}\nfunction selector(id,label,choose){"
      ],
      [
        "  let pendingStreetMotion=null;",
        "  let pendingStreetMotion=null;\n  const guidedMetroDefault=createGuidedMetroDefault();"
      ],
      [
        "  function bind(ui){\n    context=ui;",
        "  function bind(ui){\n    guidedMetroDefault.cancel();\n    context=ui;"
      ],
      [
        "if(document.hidden){population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true);}",
        "if(document.hidden){guidedMetroDefault.cancel();population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true);}"
      ],
      [
        "addEventListener('pagehide',()=>{population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true)});",
        "addEventListener('pagehide',()=>{guidedMetroDefault.cancel();population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true)});"
      ],
      [
        "if(mode==='metro'&&!inside()){guide.exited();selectedGate=null}",
        "if(mode==='metro'&&!inside()){guidedMetroDefault.cancel();guide.exited();selectedGate=null}"
      ],
      [
        "openLinePanel(context.viewport,world.area().metro,current,session.metro().actions(),async id=>{",
        "guidedMetroDefault.cancel();\n          openLinePanel(context.viewport,world.area().metro,current,session.metro().actions(),async id=>{"
      ],
      [
        "      const stops=selector('xlMapStops','选择下车站',id=>{if(stops.isConnected)void run(id)});",
        "      const stops=selector('xlMapStops','选择下车站',id=>{if(stops.isConnected)void run(id)});\n      stops.addEventListener('pointerdown',()=>guidedMetroDefault.cancel());\n      stops.addEventListener('focus',()=>guidedMetroDefault.cancel());"
      ],
      [
        "  async function act(id){\n    if(session.locked())return;",
        "  async function act(id){\n    guidedMetroDefault.cancel(); // any explicit interaction supersedes the default intent\n    if(session.locked())return;"
      ],
      [
        "      const {lineId,stationId,exitId}=g;\n      void session.transition('metro',{lineId,stationId,exitId}).then(ok=>{\n        if(!ok)context.tell",
        "      const {lineId,stationId,exitId}=g;\n      const request=guidedMetroDefault.capture(guide.plannedMetroDefault?.(g));\n      void session.transition('metro',{lineId,stationId,exitId}).then(ok=>{\n        if(request&&ok){const owner=session.metro();guidedMetroDefault.accepted(request,owner,owner.pose(),owner.sequence(),\n          frameCurrent()&&guide.plannedMetroDefaultCurrent?.(request.intent)===true)}\n        if(!ok)context.tell"
      ],
      [
        "    const actions=metro.actions();\n    const change=guide.suggestedChange(p);",
        "    const actions=metro.actions();\n    const choice=guidedMetroDefault.take({owner:metro,p,seq:metro.sequence(),actions,\n      current:token=>guide.plannedMetroDefaultCurrent?.(token)===true,foreground:frameCurrent(),\n      busy:session.locked()||metro.pending()});\n    if(choice)void session.transition('ride',{id:choice}); // choose only, no wait/board/payment\n    const change=guide.suggestedChange(p);"
      ]
    ]
  },
  "city2d.js": {
    "sha": "2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b",
    "spans": [
      [
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1'",
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1264-guided-metro-default-v1'"
      ],
      [
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1&retry=1'",
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1264-guided-metro-default-v1&retry=1'"
      ]
    ]
  }
};
export const expected={
  "city2d-rebuild-guide.js": {
    "before": "3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d",
    "after": "f6e1a2dc3f7d33aaba16792e016f1bb64d74adddf83b44fc4765dd2f2e34f627",
    "bytes": 35831,
    "originalBytes": 34016
  },
  "city2d-rebuild-game.js": {
    "before": "494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e",
    "after": "531211fa899090697e0e343d8aa25c2587eefb9311e6fce3ea9cafa81ecea81c",
    "bytes": 67474,
    "originalBytes": 64437
  },
  "city2d.js": {
    "before": "2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b",
    "after": "b27ffc1981fbb023c9815e80955a8ec7318d92689a739bf3ea1f9a4f201ea8cb",
    "bytes": 971087,
    "originalBytes": 971027
  }
};
export function stage(source){
 const names=Object.keys(specification);
 if(!(source instanceof Map)||source.size!==names.length)throw Error('three exact original source leaves required');
 const leaves=new Map();
 for(const n of names){
  const q=specification[n],pin=expected[n],raw=source.get(n);
  if(typeof raw!=='string'||sha(raw)!==q.sha||Buffer.byteLength(raw)!==pin.originalBytes)throw Error('wrong actual original source '+n);
  let s=raw;for(const[a,b]of q.spans){if(s.split(a).length!==2)throw Error('nonunique source anchor '+n);s=s.replace(a,b)}
  let inverse=s;for(const[a,b]of q.spans.slice().reverse()){if(inverse.split(b).length!==2)throw Error('nonunique inverse anchor '+n);inverse=inverse.replace(b,a)}
  if(inverse!==raw||sha(s)!==pin.after||Buffer.byteLength(s)!==pin.bytes)throw Error('exact inverse/candidate mismatch '+n);
  leaves.set(n,s);
 }
 return Object.freeze({sourceOnly:true,mayDeploy:false,officialAcceptance:false,leaves});
}
