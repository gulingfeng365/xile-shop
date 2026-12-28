// Read-only exact packed R838 local lake resume. No network, writes, routes or bindings.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const prior={
  "mainBefore": "1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d",
  "mainAfter": "bc8d24fd3e24803e6f184666eb9e91ef72466305823da8e7b472cc525b701e30",
  "assets": {
    "/city2d-visual-return.js": {
      "before": "1d45b321fa3994490fd66a7ac55f1565ce14b9f026b0a9b716d4aedc30f89a29",
      "after": "51313a3183301161261c58cd2455e4ebf1a1c9dec218482d53cf6342da0f70f6"
    },
    "/city2d.js": {
      "before": "3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719",
      "after": "d81ed8e3bf1c0141a28e39fb750e5ce0c207262a5af27f55c248f52de530f5a8"
    },
    "/open-world.html": {
      "before": "8a0cf05f99a7d141f3c06e35ea535707d40433105730d2da96308003652fdfb6",
      "after": "d580df491011251a677d2a679db59b50d1f75fc43f4cbf0c6b824ff41908a41c"
    }
  },
  "assetCount": 266,
  "inverse": true,
  "version": "88c6ee35-0f3c-400b-9b9f-979779014c27",
  "deployment": "6091cf53-673b-4a1b-af87-7585aac29a79"
};
export const laterReadOnlyPin={
  "active": "5161de9f-60cb-450c-877a-824e7574474f",
  "dep": "13b80fdd-ece2-46c5-8c6c-74265c1d22b3",
  "latest": "5161de9f-60cb-450c-877a-824e7574474f",
  "mainBefore": "cb5f0e05b3c118ff7eaba2ad2575c23f12d4b9d448a08f70b1728a38e6e19518",
  "mainAfter": "a6ed5b38aebcb7c360cc33cebabaf592dc8e7d232c98a0e9e15c5e675cf6d1a2",
  "assets": {
    "/city2d-visual-return.js": {
      "before": "1d45b321fa3994490fd66a7ac55f1565ce14b9f026b0a9b716d4aedc30f89a29",
      "after": "51313a3183301161261c58cd2455e4ebf1a1c9dec218482d53cf6342da0f70f6"
    },
    "/city2d.js": {
      "before": "d66c9d0f8275e701f1442903f1b002ac4df0de3e8482b8648f96c9dacac3d34a",
      "after": "b73b90e965e31ccdcac9a0e7091183e23ed3956c56745b94f1c44d7dafe121fd"
    },
    "/open-world.html": {
      "before": "acdd623db859e3a4c8b97c344e36f404b18f0bed217ea25f06aa5b1c7280b3d2",
      "after": "50b97dd565e6fce57dcdb33212074ee67c13f4660da261cc7d701db1392b03a6"
    }
  },
  "geometryHash": "fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396",
  "assetCount": 267,
  "moduleCount": 43,
  "inverse": true,
  "affectedOldSource": {
    "eq": {
      "lake": true,
      "apply": false,
      "remember": true,
      "pose": false,
      "stable": true,
      "visual": true,
      "rail": true
    },
    "memoryExact": true,
    "geometryExact": true,
    "actualChanged": {
      "apply": [
        4864,
        3915
      ],
      "pose": [
        706,
        550
      ]
    }
  }
};
const memorySteps=[
  [
    "function normalizePose(p,walkable){",
    "function normalizePose(p,walkable,lakewalkable=()=>false){"
  ],
  [
    " if(p.version!==2)return null;\n if(p.scene==='indoor'){",
    " if(p.version!==2)return null;\n // An explicitly local lake camera is not an ordinary walk, route or ride.\n if(p.scene==='lake'){\n  if(!Number.isSafeInteger(p.lakeKey)||p.lakeKey<=0||!lakewalkable(p.x,p.y,p.lakeKey))return null;\n  return {version:2,mode:'national-63',scene:'lake',x:p.x,y:p.y,lakeKey:p.lakeKey,at:p.at};\n }\n if(p.scene==='indoor'){"
  ],
  [
    "export function visualReturnMemory({storage,walkable,now=()=>performance.now()}){",
    "export function visualReturnMemory({storage,walkable,lakewalkable=()=>false,now=()=>performance.now()}){"
  ],
  [
    "normalizePose(JSON.parse(storage().getItem(prefix+scope)),()=>true)",
    "normalizePose(JSON.parse(storage().getItem(prefix+scope)),()=>true,()=>true)"
  ],
  [
    "normalizePose(JSON.parse(storage().getItem(prefix+scope)),walkable)",
    "normalizePose(JSON.parse(storage().getItem(prefix+scope)),walkable,lakewalkable)"
  ],
  [
    "...pose},walkable);",
    "...pose},walkable,lakewalkable);"
  ]
];
const citySteps=[
  [
    "function currentLakeCondition(){",
    "// Resume only the ordinary visual camera at a currently clear actual lake foot.\n// The protected motion/modal services retain their own position and receipts.\nfunction lakeVisualFoot(a,b,key){\n const data=society?.tradeSnapshot(),me=data?.me,scope=society?.visualReturnScope();\n const generation=me?.generation??1;\n if(!world63OwnerPlay||!national||privatePilotOptIn||motionModalActive()||\n    typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||scope!==visualScope||\n    data?.visualReturnScope!==scope||data.readOnly!==true||data.preview!==false||\n    society.live()!==true||society.sessionRejected()||typeof me?.cid!=='string'||!me.cid||\n    !Number.isSafeInteger(generation)||generation<1||\n    data.life?.generation!=null&&data.life.generation!==generation||\n    me.deceased||me.lifeStatus==='deceased'||me.ride||me.railJourney||me.serverDrive||me.coastRide||\n    me.caravan?.vehicleParking?.status==='driving'||!stableStreetView(data)||\n    trainRide||streetTramRide||roadTrip||bridgeApproach||autoTrip||busWait||\n    !Number.isFinite(a)||!Number.isFinite(b)||!Number.isSafeInteger(key)||key<=0||\n    ruralTerrain&&!ruralPointReady(a,b))return false;\n const tile=world?.at(a,b),footing=lakeFooting(tile,a,b);\n return tile?.key===key&&footing?.lake===key&&!blocker('street',a,b,world,true,true);\n}\nfunction currentLakeCondition(){"
  ],
  [
    " walkable:(a,b)=>!!world?.at(a,b)&&walkable(a,b,0)}):null;",
    " walkable:(a,b)=>!!world?.at(a,b)&&walkable(a,b,0),lakewalkable:lakeVisualFoot}):null;"
  ],
  [
    "function applySavedPose(saved){\n if(!saved)return false;\n if(saved.scene==='indoor'&&saved.locationId){",
    "function applySavedPose(saved){\n if(!saved)return false;\n if(saved.scene==='lake'){\n  if(!lakeVisualFoot(saved.x,saved.y,saved.lakeKey))return false;\n  // Do not replay a prior assist, old route, input, or a server rescue action.\n  shoreAssist=null;clearInput();path=[];nav='';x=saved.x;y=saved.y;\n  lastPaint='';visualChanged=true;destinations();refresh();return true;\n }\n if(saved.scene==='indoor'&&saved.locationId){"
  ],
  [
    " if(!visualChanged&&!force)return;\n const pose=currentPose();",
    " if(!visualChanged&&!force)return;\n const lake=manualLakeFooting();\n if(lake){\n  // Never replace a water checkpoint with a fabricated dry arrival on reload.\n  // An unconfirmed or newly conflicting identity/owner must not be saved.\n  if(lakeVisualFoot(x,y,lake.lake))visualReturn.rememberPose({scene:'lake',x,y,lakeKey:lake.lake},force);\n  return;\n }\n const pose=currentPose();"
  ],
  [
    " if(!['street','auto','drive'].includes(saved.scene)||!coordStreet(saved.x,saved.y)||",
    " if(saved.scene==='lake')return applySavedPose(saved);\n if(!['street','auto','drive'].includes(saved.scene)||!coordStreet(saved.x,saved.y)||"
  ]
];
const version='-g10-lake-local-return-v1';
function swap(s,a,b){if(s.split(a).length!==2)throw Error('one exact anchor required: '+a.slice(0,80));return s.replace(a,b)}
const edit=(s,steps)=>steps.reduce((s,[a,b])=>swap(s,a,b),s);
function readEntries(main,expectedAssetCount=prior.assetCount){const entries=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];if(!Number.isSafeInteger(expectedAssetCount)||expectedAssetCount<=0||entries.length!==expectedAssetCount)throw Error('asset count');return entries;}
function get(entries,name){const m=entries.filter(x=>x[1]===name);if(m.length!==1)throw Error('slot '+name);const s=gunzipSync(Buffer.from(m[0][2],'base64')).toString();return{s,slot:m[0][0],gz:m[0][2]}}
const gzip=async s=>Buffer.from(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
function tag(s,name){const re=new RegExp(name.replace('.','\\.')+'\\?v=[^"\\x27]+','g');const m=[...s.matchAll(re)];if(m.length!==1||m[0][0].includes(version))throw Error('cache '+name);return swap(s,m[0][0],m[0][0]+version)}
export async function composeLakeVisualReturnPacked(main,explicitParent=prior.mainBefore,expectedAssetCount=prior.assetCount){
 if(typeof main!=='string'||!(/^[a-f0-9]{64}$/.test(explicitParent))||hash(main)!==explicitParent)throw Error('exact active parent required');
 const entries=readEntries(main,expectedAssetCount),memory=get(entries,'/city2d-visual-return.js'),city=get(entries,'/city2d.js'),shell=get(entries,'/open-world.html');
 const assets={},inverse=[];let candidate=main;
 for(const [name,before,s] of [['/city2d-visual-return.js',memory,edit(memory.s,memorySteps)],['/city2d.js',city,tag(edit(city.s,citySteps),'city2d-visual-return.js')],['/open-world.html',shell,tag(shell.s,'city2d.js')]]){
  const slot=before.slot.replace(before.gz,await gzip(s));candidate=swap(candidate,before.slot,slot);inverse.unshift([slot,before.slot]);assets[name]={before:hash(before.s),after:hash(s)};
 }
 if(edit(candidate,inverse)!==main)throw Error('inverse');
 return {candidate,proof:{mainBefore:explicitParent,mainAfter:hash(candidate),assetCount:entries.length,assets,inverse:true},undo:body=>{if(hash(body)!==hash(candidate))throw Error('exact candidate required');return edit(body,inverse)}};
}
function between(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<i)throw Error(a);return s.slice(i,j)}
function rawBlocks(s){return{lake:between(s,'function manualLakeFooting(){','function steer(a,b,manual=false){'),apply:between(s,'function applySavedPose(saved){','const coordStreet='),remember:between(s,'function rememberStreetView(force=false){','function metroWalkReady'),pose:between(s,'function currentPose(){','function railArrivalPoseAt'),stable:between(s,'function stableStreetView(data){','// Public district venues'),visual:between(s,'const visualReturn=','let visualChanged='),rail:between(s,'function laterRailVisualPose(saved,arrival,packet,scope){','function resumeStreetView(){')}}
export async function extractLakeVisualReturnFixture(main){
 if(hash(main)!==prior.mainBefore)throw Error('exact R838 required for historical fixture');
 const before=readEntries(main),composed=await composeLakeVisualReturnPacked(main),after=readEntries(composed.candidate);
 const geo=get(before,'/city2d-geometry.js').s,shell=get(before,'/open-world.html').s;
 if(hash(geo)!=='fb999293fb52f65b01a54801c31811c8e84b357ba58cab467a6b34edb4cfc396')throw Error('actual map geometry hash');
 const geom=between(geo,'export const parkLakeSurface','export const suppressPassByPrompt')+between(geo,'export function blocker(room,x,y,world'," if(room.startsWith('detention-'))")+'}\n';
 const inside=geo.match(/export (?:function inside\([^]*?\n\}|const inside[^\n]*)/)?.[0];
 const panel=shell.match(/<[^>]+id="world63Lake"[^]*?<\/[^>]+>\s*<\/[^>]+>/)?.[0];
 const fixture=entries=>({memory:get(entries,'/city2d-visual-return.js').s,...rawBlocks(get(entries,'/city2d.js').s)});
 // Public fixed tile verified independently from the exact R838 80-asset native region/map fixture, #1346; no private position.
 return{before:fixture(before),after:fixture(after),geom,inside,panel,geometryHash:hash(geo),world:{"w":17496360,"h":16488560,"top":0,"tile":{"key":121,"x":7843920,"y":8347520,"dy":160,"water":[420,343,212,119],"lake":true,"streetLights":[],"boxes":[[282,585,48,43,"bus-sign"],[47,613,22,16],[207,586,22,16],[615,606,22,16],[742,646,22,16],[70,70,22,16],[727,86,22,16],[84,170,22,16],[245,131,22,16],[365,107,22,16],[660,184,22,16],[730,325,22,16],[709,498,22,16],[334,548,22,16],[529,536,22,16],[599,112,22,16],[81,291,22,16]]}},proof:composed.proof};
}
