// Source-only pinned R1244 ordinary surface link committed landing map retry.
// This module never opens a game, contacts Cloudflare or writes to production.
// It only composes exact already-authorized public asset text.
import { createHash } from 'node:crypto';

export const ordinaryLinkLandingMapRetrySuffix="-ordinary-link-landing-map-retry-v1";
function freezePlan(value){
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freezePlan(child);
    Object.freeze(value);
  }
  return value;
}
export const pinnedR1244OrdinaryLinkLandingMapRetry=freezePlan({
  "city2d-rebuild-session.js": {
    "before": "bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570",
    "after": "11c2c27af4b9287f4ac0c84d355c460b3e7291a5d60c92c3d978047edd3bd019",
    "patches": [
      [
        "  const canRecoverLinkLanding=()=>!!fault&&!!linkLandingFault;",
        "  // A verified final ordinary receipt can survive an unavailable immutable\n  // destination map. Only the map transport failure is retryable here; an\n  // invalid map, changed owner, cancelled visit or other transport is not.\n  // The next attempt reads the same original dual-CAS landing before\n  // restoring it, never sending a second acknowledgement or fare.\n  async function restoreOrdinaryLinkLanding(snapshot,last,stillCurrent=()=>true){\n    try{return await restore(snapshot,stillCurrent)}\n    catch(e){\n      if(stillCurrent()&&ordinaryLinkVisit(last)&&!last.pose.cancelled&&\n         ['bus','tram','ferry'].includes(last.model.leg.mode)&&!!last.receipt?.id&&\n         snapshot.locationPending===undefined&&\n         (temporaryMapFailure(e)||[429,500].includes(e?.status)))\n        throw new OrdinaryLandingPending('committed link landing map transport unavailable');\n      throw e;\n    }\n  }\n  const canRecoverLinkLanding=()=>!!fault&&!!linkLandingFault;"
      ],
      [
        "      if(!stillCurrent()||linkLandingFault!==candidate||await restore(snapshot,stillCurrent)===false)return false;",
        "      if(!stillCurrent()||linkLandingFault!==candidate||await restoreOrdinaryLinkLanding(snapshot,last,stillCurrent)===false)return false;"
      ],
      [
        "          await restore(snapshot);\n          return acceptLinkLanding(snapshot,last,response);",
        "          await restoreOrdinaryLinkLanding(snapshot,last);\n          return acceptLinkLanding(snapshot,last,response);"
      ]
    ]
  },
  "city2d-rebuild-game.js": {
    "before": "07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55",
    "after": "74276f1141e49e97ff460793c6c2b627a756a0b77eb431fee56ef2085b026cbf",
    "patches": [
      [
        "-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1';",
        "-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1-ordinary-link-landing-map-retry-v1';"
      ]
    ]
  },
  "city2d.js": {
    "before": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
    "after": "b285ceda01da3c194d51aec00aefcdecdecca5a348695c3ec2542c71300db586",
    "patches": [
      [
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1'",
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1'"
      ],
      [
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1&retry=1'",
        "-ordinary-local-sync-continuity-v1-driver-art-v1-curb-status-v1-ordinary-link-landing-map-retry-v1&retry=1'"
      ]
    ]
  },
  "open-world.html": {
    "before": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "after": "f4ea714c2fb67075513a68ffb14397a6b9c1f39ffbbdebfbe820f18659104ae2",
    "patches": [
      [
        "-current-activity-scene-v1-seal-stable-v2\"",
        "-current-activity-scene-v1-seal-stable-v2-ordinary-link-landing-map-retry-v1\""
      ]
    ]
  }
});

const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
function replaceOnce(text,from,to,label){
  const i=text.indexOf(from);
  if(i<0||text.indexOf(from,i+1)>=0)throw Error('nonunique '+label);
  return text.slice(0,i)+to+text.slice(i+from.length);
}
function transform(name,text,inverse=false){
  if(typeof text!=='string')throw TypeError('expected UTF-8 source');
  const plan=pinnedR1244OrdinaryLinkLandingMapRetry[name];
  if(!plan||!Object.hasOwn(pinnedR1244OrdinaryLinkLandingMapRetry,name))throw Error('unrecognized public asset');
  if(sha(text)!==(inverse?plan.after:plan.before))throw Error('unexpected exact R1244 '+name+' hash');
  const patches=inverse?[...plan.patches].reverse():plan.patches;
  let next=text;
  for(const [a,b] of patches)next=replaceOnce(next,inverse?b:a,inverse?a:b,name);
  if(sha(next)!==(inverse?plan.before:plan.after))throw Error('unexpected transformed '+name+' hash');
  return next;
}

export function composeR1244OrdinaryLinkLandingMapRetryAsset(name,text){
  const patched=transform(name,text);
  if(transform(name,patched,true)!==text)throw Error('inverse source mismatch '+name);
  return patched;
}
export function rollbackR1244OrdinaryLinkLandingMapRetryAsset(name,text){
  return transform(name,text,true);
}

// Shared compositor may consume the two city2d.js dependency-edge anchors and
// combine its own HTML cache edge in the same original asset transformation.
// No relaxed whole-asset hash acceptance; the integration owner verifies both
// original exact bytes and the complete final inverse once for shared assets.
export function ordinaryLinkLandingMapRetrySharedEdges(name){
  if(!['city2d.js','open-world.html'].includes(name))throw Error('not a shared host dependency edge');
  return pinnedR1244OrdinaryLinkLandingMapRetry[name].patches.map(pair=>[...pair]);
}
