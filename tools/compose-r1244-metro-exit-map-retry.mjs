// Source-only exact R1244 pre-ACK metro exterior signed-map window retry.
// No runtime/game/server access. Combine from one exact original asset.
import { createHash } from 'node:crypto';
import {
  ordinaryLinkLandingMapRetrySuffix,
  pinnedR1244OrdinaryLinkLandingMapRetry
} from './compose-r1244-ordinary-link-landing-map-retry.mjs';

export const metroExitMapRetrySuffix="-metro-exterior-map-retry-v1";
function freezePlan(value){
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freezePlan(child);
    Object.freeze(value);
  }
  return value;
}
export const pinnedR1244MetroExitMapRetry=freezePlan({
  "city2d-rebuild-session.js": {
    "before": "bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570",
    "after": "43a68960b1ce95f0cd256ebdd7bb7343c26c9dae78b64af0c90a94634429551a",
    "patches": [
      [
        "  async function transition(action,fields) {",
        "  let metroExitWindowRetry=null;\n  const sameMetroExitWindow=(record,before,mirror,seq,end)=>!!record&&\n    record.before===before&&record.mirror===mirror&&record.seq===seq&&end?.stage==='outside'&&\n    point(end.point)&&same(record.end.point,end.point)&&\n    ['lineId','stationId','exitId','fromId','startMs','durationMs'].every(k=>record.end[k]===end[k]);\n  const metroExitWindowDue=()=>!sameMetroExitWindow(metroExitWindowRetry,saved,metro,metro.sequence(),metro.pose())||\n    performance.now()>=metroExitWindowRetry.nextAt;\n  async function transition(action,fields) {"
      ],
      [
        "        const end=metro.pose(),before=saved,seq=metro.sequence();\n        if(end?.stage!=='outside')return false;\n        // Keep the original street locked even if the transport mirror\n        // clears before its combined ground receipt reaches the browser.\n        landing=true;\n        if(!await world.ensure(...end.point)||!world.ready(...end.point)){\n          landing=false;return false\n        }\n        const accepted=await metro.acknowledge();",
        "        const end=metro.pose(),before=saved,mirror=metro,seq=metro.sequence();\n        if(end?.stage!=='outside'||!point(end.point))return false;\n        const foreground=typeof fields?.stillCurrent==='function'?fields.stillCurrent:()=>true;\n        if(!foreground()||!metroExitWindowDue())return false;\n        // Keep the original street locked even if the transport mirror\n        // clears before its combined ground receipt reaches the browser.\n        landing=true;\n        const witness={before,mirror,seq,end:{...end,point:[...end.point]}};\n        const current=()=>sameMetroExitWindow(witness,saved,metro,metro.sequence(),metro.pose());\n        const attempts=sameMetroExitWindow(metroExitWindowRetry,before,mirror,seq,end)?\n          metroExitWindowRetry.attempts:0;\n        try{\n          if(!await world.ensure(...end.point)||!world.ready(...end.point)){\n            landing=false;return false\n          }\n        }catch(e){\n          // This is strictly before the original ACK: no owner mutation\n          // happened. Keep the exact outside journey and let the normal\n          // foreground advance loop retry only signed destination map GETs.\n          // A corrupt map, changed identity or authorization failure still\n          // follows the existing explicit fault path.\n          if(current()&&(temporaryMapFailure(e)||[429,500].includes(e?.status))){\n            metroExitWindowRetry={...witness,attempts:Math.min(6,attempts+1),\n              nextAt:performance.now()+Math.min(8000,500*2**Math.min(4,attempts))};\n            return false\n          }\n          throw e\n        }\n        if(!foreground()){landing=false;return false}\n        if(!current())throw Error('original metro exit changed during destination map read');\n        metroExitWindowRetry=null;\n        const accepted=await mirror.acknowledge();"
      ],
      [
        "      if(p.stage==='outside'&&!locked)void transition('landing');",
        "      if(p.stage==='outside'&&!locked&&metroExitWindowDue()&&(!stillCurrent||stillCurrent()))void transition('landing',{stillCurrent});"
      ]
    ]
  },
  "city2d-rebuild-game.js": {
    "before": "07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55",
    "after": "650dbfa84957dd08d0a642c02fdbd6d9fe693d0a376ba99f82239949fe4186ec",
    "patches": [
      [
        "    if(!p||p.stage==='outside')return;",
        "    if(!p)return;\n    if(p.stage==='outside'){\n      // The authoritative exterior is known, but its ground placement is\n      // not committed yet. Keep the original journey on screen without\n      // leaving stale platform controls or demanding a manual reconnect.\n      canvas.dataset.metroStage='outside';\n      canvas.dataset.metroStatus='landing-map-pending';\n      bar.hidden=true;readout.hidden=false;\n      set(readout,'正在自动加载原地铁或地道出口地图，原行程已保留。');\n      return;\n    }"
      ],
      [
        "-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1';",
        "-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-metro-exterior-map-retry-v1';"
      ]
    ]
  },
  "city2d.js": {
    "before": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
    "after": "f069cb130a0a83fd9741ae855330bd07b904027268ca8ee8f213fa604e0a4840",
    "patches": [
      [
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1'",
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-metro-exterior-map-retry-v1'"
      ],
      [
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1&retry=1'",
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-metro-exterior-map-retry-v1&retry=1'"
      ]
    ]
  },
  "open-world.html": {
    "before": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "after": "67b658c8efdc6663b9031a7a3685aa21411f929db206bc86ba38b6d9b0946008",
    "patches": [
      [
        "-current-activity-scene-v1-seal-stable-v2\"",
        "-current-activity-scene-v1-seal-stable-v2-metro-exterior-map-retry-v1\""
      ]
    ]
  }
});
const combinedAfter=freezePlan({
  "city2d-rebuild-session.js": "f60586aac77d11054d4b0c5f4ba3155f037297dcc412953df913427db1691eda",
  "city2d-rebuild-game.js": "19dc6c4d7f260b4b1ba011c04084132f6ecff0686b7e18f9f0b90e8307515723",
  "city2d.js": "f6f8a7bc66cfc50eff8d039d5e318b3b17da50e15ffe32cdc2f5497d32f183b6",
  "open-world.html": "8d5493faa0fc0c0b7db87108ec4592ad5096fd960ab1380c4064fe4baa93aacf"
});
const addMetroSuffix=([a,b])=>[a,b.replace(ordinaryLinkLandingMapRetrySuffix,ordinaryLinkLandingMapRetrySuffix+metroExitMapRetrySuffix)];
// The session changes are disjoint; the two composers share cache-query
// anchors. Compose both once from the exact original and use one final hash.
function combinedPlan(name,plan){
  const link=pinnedR1244OrdinaryLinkLandingMapRetry[name];
  if(!link||link.before!==plan.before)throw Error('original shared source pin mismatch '+name);
  let patches;
  if(name==='city2d-rebuild-session.js')patches=[...link.patches,...plan.patches];
  else if(name==='city2d-rebuild-game.js')patches=[plan.patches[0],...link.patches.map(addMetroSuffix)];
  else patches=link.patches.map(addMetroSuffix);
  return {before:plan.before,after:combinedAfter[name],patches};
}
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
function replaceOnce(text,from,to,label){
  const i=text.indexOf(from);
  if(i<0||text.indexOf(from,i+1)>=0)throw Error('nonunique '+label);
  return text.slice(0,i)+to+text.slice(i+from.length);
}
function getPlan(name,withLink){
  if(!Object.hasOwn(pinnedR1244MetroExitMapRetry,name))throw Error('unrecognized public asset');
  const plan=pinnedR1244MetroExitMapRetry[name];
  return withLink?combinedPlan(name,plan):plan;
}
function transform(name,text,withLink,inverse=false){
  if(typeof text!=='string')throw TypeError('expected UTF-8 source');
  const plan=getPlan(name,withLink);
  if(sha(text)!==(inverse?plan.after:plan.before))throw Error('unexpected exact R1244 '+name+' hash');
  let out=text;
  for(const [a,b] of inverse?[...plan.patches].reverse():plan.patches)
    out=replaceOnce(out,inverse?b:a,inverse?a:b,name);
  if(sha(out)!==(inverse?plan.before:plan.after))throw Error('unexpected transformed '+name+' hash');
  return out;
}
export function composeR1244MetroExitMapRetryAsset(name,text,{withLink=false}={}){
  const patched=transform(name,text,withLink);
  if(transform(name,patched,withLink,true)!==text)throw Error('inverse source mismatch '+name);
  return patched;
}
export function rollbackR1244MetroExitMapRetryAsset(name,text,{withLink=false}={}){
  return transform(name,text,withLink,true);
}
export function metroExitMapRetrySharedEdges(name,{withLink=false}={}){
  if(!['city2d.js','open-world.html'].includes(name))throw Error('not shared host edge');
  return getPlan(name,withLink).patches.map(pair=>[...pair]);
}
