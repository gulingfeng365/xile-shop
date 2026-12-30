// R1001 exact actual nationwide gzip asset preparation, no deployment or network.
// Three payloads only; source text anchors and hashes, never whole live assets.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
export const expected={
  "entry": "f430dd513cdecff77a01263a29b270c3dbfcad3104a9a75ab73116dc8c0586c0",
  "out": {
    "/city2d.js": {
      "base": "1d07eba003421f234ae9376793f26ecb1b75ae4fb621a2dd23c39f67bc69098b",
      "newHash": "9ada1b8c344facd72380deb19a471a4774d935bfd5cd3162d199b213ec78df70",
      "reverse": "1d07eba003421f234ae9376793f26ecb1b75ae4fb621a2dd23c39f67bc69098b",
      "exact": true,
      "counts": [
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1,
        1
      ],
      "newBytes": 816725
    },
    "/city2d-rebuild-game.js": {
      "base": "8fee230b09161198cce75e5fec7141c6e8664f38e85479348687677b900360fc",
      "newHash": "e06fa75e86f7fb60571efa8971361a55db1f0cafc4ae7540717bff9c3d53fe9b",
      "reverse": "8fee230b09161198cce75e5fec7141c6e8664f38e85479348687677b900360fc",
      "exact": true,
      "counts": [
        1
      ],
      "newBytes": 31915
    },
    "/city2d-rebuild-session.js": {
      "base": "7deb84fc2a414c95b7ea0496782669a4f0ba4a675fbf2d389a92d69070390bd2",
      "newHash": "192afa74527d94a4d901c71a9aa9af36b3834e520fac120819ab97d29fd611a2",
      "reverse": "7deb84fc2a414c95b7ea0496782669a4f0ba4a675fbf2d389a92d69070390bd2",
      "exact": true,
      "counts": [
        1,
        1,
        1,
        1,
        1
      ],
      "newBytes": 38000
    }
  }
};
export const patches={
  "/city2d.js": [
    [
      "const reviewed=rebuilt?.session.scope===scope;\n registeredPickupPending=true;registeredPickupPermit=null;\n let permitted=false,legacyFallback=!reviewed,issued=false,foot=null,footSeq=null;\n const current=()=>scope===society.visualReturnScope()&&registeredTitle(depot.model)?.key===key&&!car&&Math.hypot(x-point.x,y-point.y)<=2;",
      "const session=rebuilt?.session,reviewed=session?.scope===scope;\n registeredPickupPending=true;registeredPickupPermit=null;\n let permitted=false,legacyFallback=!reviewed,issued=false,foot=null,footSeq=null,footHold=null,mountAllowed=false;\n const localCurrent=()=>scope===society.visualReturnScope()&&registeredTitle(depot.model)?.key===key&&!car&&Math.hypot(x-point.x,y-point.y)<=2&&\n  (!reviewed||rebuilt?.session===session&&reviewedMapIdentityReady()&&session.scene()==='street');\n const current=()=>localCurrent()&&(!reviewed||!footHold||footHold.current());"
    ],
    [
      "if(foot)registeredPickupAwaiting={scope,key,cid:person?.cid,generation:person?.generation,foot:[...foot],footSeq};\n  tell('原提车许可尚未确认，步行位置已保留。再次点击上车将先核对原许可，不会自动重新提交。');",
      "if(reviewed&&(scope!==society.visualReturnScope()||rebuilt?.session!==session))return;\n  if(foot)registeredPickupAwaiting={scope,key,cid:person?.cid,generation:person?.generation,foot:[...foot],footSeq};\n  tell('原提车许可尚未确认，步行位置已保留。再次点击上车将先核对原许可，不会自动重新提交。');"
    ],
    [
      "if(!await rebuilt.session.flush()||!current()){\n    tell('真实到门位置尚未确认，请停稳后重新上车。');return;\n   }\n   const saved=rebuilt.session.saved();",
      "footHold=await session.holdStreetFoot?.();\n   if(!footHold||!current()){\n    tell('真实到门位置尚未确认，请停稳后重新上车。');return;\n   }\n   const saved=session.saved();"
    ],
    [
      "foot=[...saved.point];footSeq=saved.seq;",
      "if(saved.seq!==footHold.seq||saved.point.some((v,i)=>v!==footHold.point[i]))return;\n   foot=[...saved.point];footSeq=saved.seq;"
    ],
    [
      "if(current()){\n      registeredPickupPermit={id:pickup.id,key,scope,claim:reviewed?{...claim,ground:{point:[...foot],seq:footSeq}}:null};registeredPickupAwaiting=null;permitted=true\n     }",
      "if(current()){\n      registeredPickupPermit={id:pickup.id,key,scope,claim:reviewed?{...claim,ground:{point:[...foot],seq:footSeq}}:null};registeredPickupAwaiting=null;permitted=true\n     }else if(reviewed){holdPickup();return}"
    ],
    [
      "}finally{\n  registeredPickupPending=false;\n }\n if(!current()||!permitted&&!legacyFallback)return;\n registeredPickupFallback=!permitted;",
      "}finally{\n  mountAllowed=current();footHold?.release();registeredPickupPending=false;\n  if(!mountAllowed){registeredPickupPermit=null;if(reviewed&&issued)holdPickup()}\n }\n if(!mountAllowed||!localCurrent()||!permitted&&!legacyFallback)return;\n registeredPickupFallback=!permitted;"
    ],
    [
      "(!reviewed||rebuilt?.session===session&&reviewedMapIdentityReady()&&session.scene()==='street');",
      "(!reviewed||rebuilt?.session===session&&reviewedMapIdentityReady()&&!document.hidden&&canPlanAtFeet()&&session.scene()==='street'&&\n  society.tradeSnapshot()?.me?.cid===person?.cid&&society.tradeSnapshot()?.me?.generation===person?.generation);"
    ],
    [
      "const {prepareRebuildGame}=await import('./city2d-rebuild-game.js?v=retail-current-model-v1');",
      "const {prepareRebuildGame}=await import('./city2d-rebuild-game.js?v=retail-current-model-v1-pickup-foot-hold-v1');"
    ],
    [
      "footSeq=null,footHold=null,mountAllowed=false;",
      "footSeq=null,footHold=null,mountAllowed=false,expired=false,deadline=null;"
    ],
    [
      "const current=()=>localCurrent()&&(!reviewed||!footHold||footHold.current());",
      "const current=()=>!expired&&localCurrent()&&(!reviewed||!footHold||footHold.current());"
    ],
    [
      "foot=[...saved.point];footSeq=saved.seq;\n  }\n  {",
      "foot=[...saved.point];footSeq=saved.seq;\n   deadline=setTimeout(()=>{\n    expired=true;footHold.release();\n    if(scope===society.visualReturnScope()&&rebuilt?.session===session){\n     if(issued)holdPickup();\n     else tell('原提车位置核对超时，尚未提交提车；已恢复合法步行。');\n    }\n   },15000);\n  }\n  {"
    ],
    [
      "mountAllowed=current();footHold?.release();registeredPickupPending=false;",
      "mountAllowed=current();clearTimeout(deadline);footHold?.release();registeredPickupPending=false;"
    ]
  ],
  "/city2d-rebuild-game.js": [
    [
      "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296';",
      "import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1';"
    ]
  ],
  "/city2d-rebuild-session.js": [
    [
      "  async function transition(action,fields) {",
      "  // The original registered-vehicle owner needs one exact, committed\n  // pedestrian entry while its separate permit/identity read is underway.\n  // Existing scene locks prevent a competing local move/scene write; they\n  // grant neither a vehicle nor a new ground receipt.\n  async function holdStreetFoot(){\n    if(locked||fault||riding()||floor||metro.pose()||metro.pending()||saved.scene!=='street')return null;\n    locked=true;\n    let retained=false;\n    try{\n      if(!await flush()||fault||riding()||floor||metro.pose()||metro.pending()||\n        saved.scene!=='street'||!point(saved.point)||!Number.isSafeInteger(saved.seq)||\n        sending||steps.length||!same(position,saved.point)||!same(street,saved.point))return null;\n      const seq=saved.seq,foot=Object.freeze([...saved.point]);let active=true;\n      retained=true;\n      return Object.freeze({seq,point:foot,\n        current:()=>active&&locked&&!fault&&!sending&&!steps.length&&!riding()&&!floor&&!metro.pose()&&!metro.pending()&&\n          saved.scene==='street'&&saved.seq===seq&&same(saved.point,foot)&&same(street,foot)&&same(position,foot),\n        release(){if(active){active=false;locked=false}}\n      });\n    }finally{if(!retained)locked=false}\n  }\n  async function transition(action,fields) {"
    ],
    [
      "pin,map,world,scope,advance,ready,flush,mark,movementBackpressure,transition",
      "pin,map,world,scope,advance,ready,flush,mark,movementBackpressure,holdStreetFoot,transition"
    ],
    [
      "async function holdStreetFoot(){",
      "async function holdStreetFoot(timeoutMs=15000){"
    ],
    [
      "let retained=false;\n    try{\n      if(!await flush()||fault",
      "let retained=false,deadline;\n    try{\n      const flushed=await Promise.race([flush(),new Promise(resolve=>{deadline=setTimeout(()=>resolve(false),timeoutMs)})]);\n      if(!flushed||fault"
    ],
    [
      "}finally{if(!retained)locked=false}\n  }\n  async function transition",
      "}finally{clearTimeout(deadline);if(!retained)locked=false}\n  }\n  async function transition"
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
