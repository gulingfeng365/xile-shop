// R1013 exact actual nationwide gzip asset preparation; no deployment or network.
// Three payloads only; source text anchors and hashes, never whole live assets.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const expected={
  "entry": "7c932860bfda2da7669e5df7b902311d062a9d612a47d81ab5427328aaa95ea6",
  "out": {
    "/city2d.js": {
      "base": "78ec21fa5f91a9b6687f3c246a85a03918874283592f39323dac5e538ec29aa5",
      "newHash": "26a384be394b9462304910d33df1945b2bb7b243b898db9c5f2d8664395d2ef0",
      "reverse": "78ec21fa5f91a9b6687f3c246a85a03918874283592f39323dac5e538ec29aa5",
      "exact": true,
      "counts": [
        1,
        1,
        1,
        1,
        1
      ]
    },
    "/city2d-rebuild-game.js": {
      "base": "e06fa75e86f7fb60571efa8971361a55db1f0cafc4ae7540717bff9c3d53fe9b",
      "newHash": "813ae24a95081ee152e58e881dfc606e4e628e3542e2467936ba1146e8394676",
      "reverse": "e06fa75e86f7fb60571efa8971361a55db1f0cafc4ae7540717bff9c3d53fe9b",
      "exact": true,
      "counts": [
        1
      ]
    },
    "/city2d-rebuild-session.js": {
      "base": "192afa74527d94a4d901c71a9aa9af36b3834e520fac120819ab97d29fd611a2",
      "newHash": "8563df381655d668d29043f4d8471da2ce2cbcf8d7bf9b410520feb94678c6b3",
      "reverse": "192afa74527d94a4d901c71a9aa9af36b3834e520fac120819ab97d29fd611a2",
      "exact": true,
      "counts": [
        1,
        1,
        1,
        1,
        1
      ]
    }
  }
};
export const patches={
  "/city2d.js": [
    [
      "  const binding=JSON.parse(rebuildBinding.textContent);\n  const {prepareRebuildGame}=await import('./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1');\n  return await prepareRebuildGame(binding);\n",
      "  const binding=JSON.parse(rebuildBinding.textContent);\n  const {prepareRebuildGame}=await import('./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1-link-landing-recovery-v1');\n  return await prepareRebuildGame(binding);\n"
    ],
    [
      " const session=rebuilt?.session,note=$('world63LoadingText');\n const recoverable=!!session?.canRecoverMovement?.()&&session.fault()===message&&reviewedMapIdentityReady();\n if(!recoverable)clearReviewedMoveRecovery();\n",
      " const session=rebuilt?.session,note=$('world63LoadingText');\n const linkLanding=!!session?.canRecoverLinkLanding?.();\n const canRecover=()=>linkLanding?session?.canRecoverLinkLanding?.():session?.canRecoverMovement?.();\n const recoverable=!!canRecover()&&session.fault()===message&&reviewedMapIdentityReady();\n if(!recoverable)clearReviewedMoveRecovery();\n"
    ],
    [
      "  let target=null;\n  if(session.saved().scene==='street'&&canPlanAtFeet()&&!streetTramRide){\n   if(autoTrip?.scope===session.scope&&['approach','verify-approach','metro-approach','coast-approach','last','resume-connector'].includes(autoTrip.state))\n",
      "  let target=null;\n  if(!linkLanding&&session.saved().scene==='street'&&canPlanAtFeet()&&!streetTramRide){\n   if(autoTrip?.scope===session.scope&&['approach','verify-approach','metro-approach','coast-approach','last','resume-connector'].includes(autoTrip.state))\n"
    ],
    [
      "   {name:target.name,x:target.x,y:target.y}:null;\n  const record={scope:session.scope,intent,control:button('重新核对位置',async()=>{\n   if(reviewedMoveRecovery!==record||document.hidden||!reviewedMapIdentityReady()||session.scope!==record.scope||\n      !session.canRecoverMovement()||record.control.disabled)return;\n   record.control.disabled=true;\n   const recovered=await session.recoverMovementFault(()=>reviewedMoveRecovery===record&&!document.hidden&&\n    reviewedMapIdentityReady()&&session.scope===record.scope);\n   if(reviewedMoveRecovery!==record||!reviewedMapIdentityReady()||session.scope!==record.scope)return;\n   if(!recovered){record.control.disabled=false;if(!session.canRecoverMovement())clearReviewedMoveRecovery();return}\n   clearReviewedMoveRecovery();clearInput();lastAutoNavAdvance=null;last=performance.now();\n",
      "   {name:target.name,x:target.x,y:target.y}:null;\n  const record={scope:session.scope,intent,control:button(linkLanding?'重新核对下车位置':'重新核对位置',async()=>{\n   if(reviewedMoveRecovery!==record||document.hidden||!reviewedMapIdentityReady()||session.scope!==record.scope||\n      !canRecover()||record.control.disabled)return;\n   record.control.disabled=true;\n   const current=()=>reviewedMoveRecovery===record&&!document.hidden&&reviewedMapIdentityReady()&&session.scope===record.scope;\n   const recovered=linkLanding?await session.recoverLinkLandingFault(current):await session.recoverMovementFault(current);\n   if(reviewedMoveRecovery!==record||!reviewedMapIdentityReady()||session.scope!==record.scope)return;\n   if(!recovered){record.control.disabled=false;if(!canRecover())clearReviewedMoveRecovery();return}\n   clearReviewedMoveRecovery();clearInput();lastAutoNavAdvance=null;last=performance.now();\n"
    ],
    [
      "   }\n   if(record.intent&&!document.hidden&&session.saved().scene==='street'&&canPlanAtFeet()&&\n",
      "   }\n   if(linkLanding){tell('已核实原下车位置，可以从此处继续。');return}\n   if(record.intent&&!document.hidden&&session.saved().scene==='street'&&canPlanAtFeet()&&\n"
    ]
  ],
  "/city2d-rebuild-game.js": [
    [
      "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1';",
      "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1';"
    ]
  ],
  "/city2d-rebuild-session.js": [
    [
      "  let guide=initial.guide??null;\n  let sending=null,locked=false,landing=false,fault=null,movementFault=null,steps=[],lastSave=0,onChange=()=>{};\n  let queuedMotionDistance=0,inFlightMotionDistance=0;\n",
      "  let guide=initial.guide??null;\n  let sending=null,locked=false,landing=false,fault=null,movementFault=null,linkLandingFault=null,steps=[],lastSave=0,onChange=()=>{};\n  let queuedMotionDistance=0,inFlightMotionDistance=0;\n"
    ],
    [
      "  }\n  // The mode has an independent sequence. A pending write may have\n",
      "  }\n  function linkLandingRead(){\n    let failure=null;\n    return {\n      read:async()=>{\n        try{const result=await exchange('pose');failure=null;return result}\n        catch(e){failure=e;throw e}\n      },\n      transient:e=>e===failure&&(e instanceof TypeError||[408,429,502,503,504].includes(e?.status))\n    };\n  }\n  const canRecoverLinkLanding=()=>!!fault&&!!linkLandingFault;\n  function retireLinkLandingFault(){\n    linkLandingFault=null;\n    fault='尚未确认交通出站位置。请重新连接核对，原行程已保留。';\n  }\n  function acceptLinkLanding(snapshot,last,response){\n    transfers.air=snapshot.air;transfers.link=snapshot.link;guide=snapshot.guide??null;\n    // Derived local flag: the same original double CAS, never a new\n    // ticket, seat or payment. A normal acknowledgement retains its own\n    // original response; a lost one can only use the verified owner read.\n    const confirmed=response?.ok?response:{...snapshot.link,recoveredLanding:true,...(last.nextRail?{nextRail:last.nextRail}:{})};\n    transfers.link=confirmed;onChange('scene');return confirmed;\n  }\n  async function recoverLinkLandingFault(stillCurrent=()=>true){\n    if(!canRecoverLinkLanding()||locked||sending||!stillCurrent())return false;\n    locked=true;\n    const candidate=linkLandingFault,{before,last,response}=candidate,owner=linkLandingRead();\n    try{\n      if(saved.seq!==before.seq||!same(saved.point,before.point)||saved.scene!=='street'||\n         transfers.link?.seq!==last.seq||riding()!=='link'||floor||metro.pose()){\n        retireLinkLandingFault();return false;\n      }\n      const snapshot=await readLinkLandingReceipt(before,last,owner.read,verified);\n      if(!stillCurrent()||linkLandingFault!==candidate||await restore(snapshot,stillCurrent)===false)return false;\n      linkLandingFault=null;fault=null;\n      acceptLinkLanding(snapshot,last,response);\n      return true;\n    }catch(e){\n      if(!owner.transient(e))retireLinkLandingFault();\n      return false;\n    }finally{locked=false}\n  }\n  // The mode has an independent sequence. A pending write may have\n"
    ],
    [
      "        }\n        const snapshot=await readLinkLandingReceipt(saved,last,()=>exchange('pose'),verified);\n        await restore(snapshot);\n        transfers.air=snapshot.air;transfers.link=snapshot.link;guide=snapshot.guide??null;\n        // Derived local flag: both actual server CAS went forward precisely\n        // once at the old visit's verified endpoint. The original owner did\n        // not return a second seat or a new payment receipt.\n        const confirmed=response?.ok?response:{...snapshot.link,recoveredLanding:true,...(last.nextRail?{nextRail:last.nextRail}:{})};\n        transfers.link=confirmed;onChange('scene');\n        return confirmed;\n      }\n",
      "        }\n        const before=saved,owner=linkLandingRead();\n        try{\n          const snapshot=await readLinkLandingReceipt(before,last,owner.read,verified);\n          await restore(snapshot);\n          return acceptLinkLanding(snapshot,last,response);\n        }catch(e){\n          // Only the original acknowledgement was sent; after an actual\n          // read/transport outage retain its exact old owner and endpoint\n          // for an explicit read-only retry. No new ACK, fare or trip.\n          if(owner.transient(e))linkLandingFault={before,last,response};\n          throw e;\n        }\n      }\n"
    ],
    [
      "         mode==='air'&&civilianAirExit(last)))\n        fault='尚未确认交通出站位置。请重新连接核对，原行程已保留。';\n      return null;\n",
      "         mode==='air'&&civilianAirExit(last)))\n        fault=linkLandingFault?'交通下车位置暂未读到。原行程已保留，可以重新核对。':'尚未确认交通出站位置。请重新连接核对，原行程已保留。';\n      return null;\n"
    ],
    [
      "  return Object.freeze({\n    pin,map,world,scope,advance,ready,flush,mark,movementBackpressure,holdStreetFoot,transition,search,destination,directions,bookmark,confirm,confirmRegisteredPark,canRecoverMovement,recoverMovementFault,guide:()=>guide,\n    travel,journey:kind=>transfers[kind],\n",
      "  return Object.freeze({\n    pin,map,world,scope,advance,ready,flush,mark,movementBackpressure,holdStreetFoot,transition,search,destination,directions,bookmark,confirm,confirmRegisteredPark,canRecoverMovement,recoverMovementFault,canRecoverLinkLanding,recoverLinkLandingFault,guide:()=>guide,\n    travel,journey:kind=>transfers[kind],\n"
    ]
  ]
};
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Unique original anchor missing');return s.replace(a,b)}
export function prepareAsset(name,original){
 const target=expected.out[name],pairs=patches[name];
 if(!target||sha(original)!==target.base)throw Error('Unverified asset: '+name);
 let s=original;for(const[a,b]of pairs)s=exact(s,a,b);
 if(sha(s)!==target.newHash)throw Error('Unexpected candidate '+name);
 let reverse=s;for(const[a,b]of [...pairs].reverse())reverse=exact(reverse,b,a);
 if(reverse!==original)throw Error('Inverse failed '+name);
 return s
}
export function prepareMapEntry(entry){
 if(sha(entry)!==expected.entry)throw Error('Unverified original entry');
 let prepared=entry;const results={};
 for(const name of Object.keys(patches)){
  const pattern=new RegExp(JSON.stringify(name).replace(/[.*+?^$\\{}()|[\]\\]/g,"\\$&")+':"([A-Za-z0-9+/=]+)"','g'),matches=[...entry.matchAll(pattern)];
  if(matches.length!==1)throw Error('Unexpected embedded asset '+name);
  const b64=matches[0][1],raw=gunzipSync(Buffer.from(b64,'base64')).toString('utf8');
  const candidate=prepareAsset(name,raw);results[name]={original:raw,candidate};
  prepared=exact(prepared,b64,gzipSync(candidate,{level:9}).toString('base64'));
 }
 return {prepared,results,originalEntry:entry}
}

