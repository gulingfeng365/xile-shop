// R1264 exact source-only truthful metro fare presentation; no payment or eligibility changes.
import{createHash}from'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const specification={
  "city2d-rebuild-metro-session.js": {
    "sha": "27b9edb95b962b076112c16ee00b4202280bbc320d6a32b1209405663f3948d4",
    "spans": [
      [
        "          else if(q.id==='board')out.label='核对票价中';\n        }\n        return out;",
        "          else if(q.id==='board')out.label='核对票价中';\n        }else if(!metered&&(q.id==='board'||q.id==='wait')){\n          // No authoritative ticket quote is present. This is not a free-fare proof;\n          // keep the original eligibility and action semantics unchanged.\n          out.label+=' · 票价未核实';\n        }\n        return out;"
      ]
    ]
  },
  "city2d-rebuild-session.js": {
    "sha": "a1638e20baf079315847b33c4cbb4cf2a4ad0ff5b7c9a72a69d84f6b2da9fc6f",
    "spans": [
      [
        "import {createMetroSession} from './city2d-rebuild-metro-session.js?v=w63owner3-nation296-metro-entry-owner-v1-metro-passive-ground-v1-metro-idle-owner-v1-metro-active-ground-v1-metro-alight-intent-v1';",
        "import {createMetroSession} from './city2d-rebuild-metro-session.js?v=w63owner3-nation296-metro-entry-owner-v1-metro-passive-ground-v1-metro-idle-owner-v1-metro-active-ground-v1-metro-alight-intent-v1-r1264-fare-unverified-v1';"
      ]
    ]
  },
  "city2d-rebuild-game.js": {
    "sha": "494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e",
    "spans": [
      [
        "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-r1263-transition-fb55585dc25a-r1263-shoulder-40d93ca722e4-mall-common-v1';",
        "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-signed-walk-apron-828a277a3bab-walk-failure-74a2b133fc7e-sliced-walk-799c4d30632d-cold-final-20253da6126d-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-r1263-transition-fb55585dc25a-r1263-shoulder-40d93ca722e4-mall-common-v1-r1264-fare-unverified-v1';"
      ]
    ]
  },
  "city2d.js": {
    "sha": "2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b",
    "spans": [
      [
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1'",
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1264-fare-unverified-v1'"
      ],
      [
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1&retry=1'",
        "'./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-store-counter-offer-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-touch-intent-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-dock-car-false-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-near-match-v1-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-6a11b972e8f1-park-confirmed-read-7e92fb8316f4-signed-walk-apron-53a1dc648aa8-walk-failure-03b6ea2c6be8-sliced-walk-033754a989f9-cold-final-9bfec6e4c95a-service-floor-104209c632a0-signed-building-vertical-v1-r1260-narrow-ui-73e470eceedc78da-r1262-readonly-scene-route-clock-a-v1-native-door-phase-v1-local-sparse-58fa331f54c0-8b23ca9ab9cc-native-roster-appearance-v1-2bbe05c3ec10-r1263-transition-fb55585dc25a-r1263-area-labels-a6c3bceb5499-r1263-shoulder-40d93ca722e4-r1263-retail-final-floor-407f45735545-mall-common-v1-r1264-fare-unverified-v1&retry=1'"
      ]
    ]
  }
};
export const expected={
  "city2d-rebuild-metro-session.js": {
    "before": "27b9edb95b962b076112c16ee00b4202280bbc320d6a32b1209405663f3948d4",
    "after": "311eec8cd23b926dfdd118b4dd20ff7e42f3b2752f5fa2936bea7851b0e7a402",
    "bytes": 14546,
    "originalBytes": 14280
  },
  "city2d-rebuild-session.js": {
    "before": "a1638e20baf079315847b33c4cbb4cf2a4ad0ff5b7c9a72a69d84f6b2da9fc6f",
    "after": "c9228dc5bbb6a8cada8a6e68185a135eff99318108e930af4df8e092b8583749",
    "bytes": 166197,
    "originalBytes": 166172
  },
  "city2d-rebuild-game.js": {
    "before": "494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e",
    "after": "c52df9eaaad7aaa2eccfab285ba9a1e5e4500d14a432ed950573d522efcc74de",
    "bytes": 64462,
    "originalBytes": 64437
  },
  "city2d.js": {
    "before": "2238264fb4dcf09b27de2778c92b4022edaa3f172628b0ace668364ac77ba35b",
    "after": "27cc0dcaed4640290df1b31278e13684b2fb3050e7f277248c78a49ee604dbe5",
    "bytes": 971077,
    "originalBytes": 971027
  }
};
export function stage(original){
 const names=Object.keys(specification);
 if(!(original instanceof Map)||original.size!==names.length)throw Error('exact four source leaves required');
 const out=new Map();
 for(const name of names){
  let raw=original.get(name),q=specification[name],pin=expected[name];
  if(typeof raw!=='string'||sha(raw)!==q.sha||Buffer.byteLength(raw)!==pin.originalBytes)throw Error('wrong immutable R1264 source '+name);
  let s=raw;for(const[a,b]of q.spans){if(s.split(a).length!==2)throw Error('ambiguous same-leaf seam '+name);s=s.replace(a,b)}
  let inverse=s;for(const[a,b]of q.spans.slice().reverse()){if(inverse.split(b).length!==2)throw Error('ambiguous inverse '+name);inverse=inverse.replace(b,a)}
  if(inverse!==raw||sha(s)!==pin.after||Buffer.byteLength(s)!==pin.bytes)throw Error('exact inverse/candidate digest '+name);
  out.set(name,s);
 }
 return Object.freeze({sourceOnly:true,mayDeploy:false,officialAcceptance:false,leaves:out});
}
