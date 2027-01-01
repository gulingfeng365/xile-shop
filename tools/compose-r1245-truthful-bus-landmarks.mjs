// Exact R1245 public street landmark / surveyed bus choice candidate.
// Source-only: no deployment, data writes, actual game execution or new stops.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const require=(ok,m)=>{if(!ok)throw Error('R1245 bus landmarks: '+m)};
function freezePlan(v){
 if(v&&typeof v==='object'){for(const x of Object.values(v))freezePlan(x);Object.freeze(v)}
 return v
}
export const R1245BusLandmarkPins=freezePlan({
  "city2d.js": {
    "owner": "world63-map296-entry.mjs",
    "name": "city2d.js",
    "originalModule": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
    "candidateModule": "4b98b4322df3a48fc7c433385b357339d7b76f3bdb039527b09c0e7d61ed069b",
    "original": "ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4",
    "candidate": "dec17d5728ee8d6965c03b95834cfe7e320ee487475e8b6dcfba523d4b6734ad",
    "originalPacked": "f25b35c124466ce1dec2f6f99142ddde74c115e8bb9134a615f90aa3e71b0e28",
    "candidatePacked": "3633efe1cea91c11fd23fa4ea96a8da8295fe0f1698cb5edd6c6a75eb19b6710",
    "bytes": 900585,
    "exactInverse": true,
    "patches": [
      [
        "function renderedBlock(tile){return localStreetMarker(tile)?{...tile,streetMarker:true}:tile}",
        "// The generic block pole is a landmark, never a service witness. Actual\n// surveyed stops keep their separate named screen plates in drawBusSigns.\nfunction renderedBlock(tile){\n const generic=world63OwnerPlay&&tile?.key&&tile.stops?.['stop'+tile.key]?.[2]==='公交站';\n return generic?{...tile,streetMarker:true}:tile\n}\nfunction genericStreetBusMarker(k){\n return world63OwnerPlay&&!indoor()&&typeof k==='string'&&k.startsWith('stop')&&street[k]?.[2]==='公交站'\n}\nfunction nearbyInteractionCaption(k){\n return path.length?'步行中…':k?(genericStreetBusMarker(k)?'查看附近运营公交站':pois()[k][3]):'靠近入口互动'\n}",
        1
      ],
      [
        "action.textContent=path.length?'步行中…':k?pois()[k][3]:'靠近入口互动'",
        "action.textContent=nearbyInteractionCaption(k)",
        3
      ],
      [
        "$('step').textContent=guiding?waypoint.name:(path.length&&!nav?'地图标记':locNames[point]);",
        "$('step').textContent=guiding?waypoint.name:(path.length&&!nav?'地图标记':genericStreetBusMarker(point)?'街边路标':locNames[point]);",
        1
      ],
      [
        "  if(world63OwnerPlay&&!indoor()&&!locNames[k]&&/^YD-[A-Z0-9-]+ /.test($('pin').textContent)){",
        "  if(genericStreetBusMarker(k))$('pin').textContent='街边路标';\n  if(world63OwnerPlay&&!indoor()&&!locNames[k]&&/^YD-[A-Z0-9-]+ /.test($('pin').textContent)){",
        1
      ],
      [
        "function dialogAt(id){\n  const bus=id==='bus'||id.startsWith('stop');",
        "function dialogAt(id){\n  if(genericStreetBusMarker(id)){\n   // A verified operating curb may coexist with the generic artwork.\n   // Only the original platform predicate may expose its waiting menu.\n   if(manualBusChoices().length)return openManualBusMenu();\n   $('title').textContent='街边路标';\n   $('body').textContent='此处画面上的通用路标不代表已经核实的运营公交站牌；请按实际路线和站位查看附近公交。';\n   const v=$('visit');v.hidden=true;v.removeAttribute('href');v.textContent='';\n   $('rides').replaceChildren(button('查看附近运营公交站',()=>{modal.close();openDestinationFinder()}),\n    button('返回街道',()=>modal.close()));\n   clearInput();modal.showModal();return\n  }\n  const bus=id==='bus'||id.startsWith('stop');",
        1
      ],
      [
        "  const route=choices.filter(q=>q.leg.line.route===v.route||q.leg.line.name===v.line);\n  const best=(route.length?route:choices).sort((a,b)=>a.range-b.range)[0];\n  const here=best&&arrivedAtTransitPlatform(best.station,'公交');\n  $('body').textContent=pausedWorld?'世界时钟暂停，暂不能上车。':\n   here?'已到'+best.leg.from+'站。等这条线的实车停稳开门，地图上才会显示上车按钮。':\n    best?'不能在车道上拦车上车。从当前位置走到'+best.leg.from+'站，再等'+busNumber(best.leg.line)+'停稳开门。':\n     '这是路上行驶的车辆，不是当前可上车的班次。请在「找地点」查看公交班次。';\n  const next=button(here?'在本站候车':best?'导航到可乘站牌':'查看已开公交',()=>{\n   modal.close();\n   if(here){if(!silverService.wait(best.leg))tell('请走到本站候车点。');return}\n   if(best){guideWalkingDestination(best.leg.from+' · 公交站牌',best.point.x,best.point.y);return}\n   openTransportDesk()\n  });",
        "  // A painted vehicle or repeated display name is not an operating\n  // itinerary. Only its original exact route may select that service.\n  const route=choices.filter(q=>q.leg.line.route===v.route);\n  const sameRoute=route.length>0,best=(sameRoute?route:choices).sort((a,b)=>a.range-b.range)[0];\n  const here=best&&arrivedAtTransitPlatform(best.station,'公交');\n  $('body').textContent=pausedWorld?'世界时钟暂停，暂不能上车。':\n   !sameRoute?'当前车辆没有核实到同车可乘班次；附近运营线路与这辆车不是同一凭证。'+\n     (best?' 最近核实站位：'+best.leg.from+'。':' 请在「找地点」查看公交班次。'):\n    here?'已到'+best.leg.from+'站。等这条线的实车停稳开门，地图上才会显示上车按钮。':\n     '不能在车道上拦车上车。从当前位置走到'+best.leg.from+'站，再等'+busNumber(best.leg.line)+'停稳开门。';\n  const next=button(here?(sameRoute?'在本站候车':'查看本站运营线路'):best?(sameRoute?'导航到可乘站牌':'导航到附近运营站牌'):'查看已开公交',()=>{\n   modal.close();\n   if(!best){openTransportDesk();return}\n   // Resolve the original service and curb again; a waiting label or\n   // a changed timetable never confers a seat or new boarding right.\n   const l=best.leg,current=silverService.services().find(q=>q.line.route===l.line.route&&q.from===l.from&&q.to===l.to&&q.throughTo===l.throughTo);\n   const station=current&&routeStop(current.from),point=station&&transitPlatformPoint(station,'公交');\n   if(!point||!walkable(point.x,point.y,0)){tell('这处运营站位已变化，请重新查看公交。');return}\n   if(arrivedAtTransitPlatform(station,'公交')){\n    if(!sameRoute){openManualBusMenu();return}\n    if(!silverService.wait(current))tell('请走到本站候车点。');return\n   }\n   guideWalkingDestination(current.from+' · 公交站牌',point.x,point.y)\n  });",
        1
      ]
    ]
  },
  "open-world.html": {
    "owner": "worker.js",
    "name": "open-world.html",
    "originalModule": "b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f",
    "candidateModule": "778a2f90fa00cbe834ff8411dc76dd4b9772026b1da0e8e74bc2c9b96a5dd6f6",
    "original": "fc8a6999cf4678dfe5526925d3d189d4ae927c67f5d39f118dc1e04424e9d1f5",
    "candidate": "9062dc8e57d41806da8601134aed44d7cf8977f64f416021f0f0b13d19313df1",
    "originalPacked": "f34f626ff7b4e4ed3a34dbfc6746934f2f9111095ea0ec4ded200e6a9f217c53",
    "candidatePacked": "1387a07fd62cc454aac50463089cd048d4fd013ee8a916866801d05fddf131a3",
    "bytes": 19281,
    "exactInverse": true,
    "patches": [
      [
        "-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-retail-v1\"",
        "-ordinary-link-landing-map-retry-v1-metro-exterior-map-retry-v1-street-order-retail-v1-truthful-bus-landmark-v1\"",
        1
      ]
    ]
  }
});
function transform(name,text,inverse=false){
 require(Object.hasOwn(R1245BusLandmarkPins,name)&&typeof text==='string','known public asset');
 const plan=R1245BusLandmarkPins[name];
 require(sha(text)===(inverse?plan.candidate:plan.original),'asset parent hash '+name);
 let out=text;
 for(const [a,b,n] of inverse?[...plan.patches].reverse():plan.patches){
  const x=inverse?b:a,y=inverse?a:b;
  require(out.split(x).length===n+1,'literal anchor count '+name);
  out=out.split(x).join(y)
 }
 require(sha(out)===(inverse?plan.original:plan.candidate),'asset output hash '+name);
 return out
}
export function composeR1245BusLandmarkAsset(name,source){
 const out=transform(name,source);
 require(transform(name,out,true)===source,'exact source inverse '+name);
 return out
}
export const rollbackR1245BusLandmarkAsset=(name,source)=>transform(name,source,true);
function readSlot(module,name){
 const key='"/'+name+'":"',i=module.indexOf(key),start=i+key.length,end=module.indexOf('"',start);
 require(i>=0&&module.indexOf(key,i+1)<0&&end>start,'unique packed asset '+name);
 const packed=module.slice(start,end);
 require(packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),'gzip form');
 const bytes=Buffer.from(packed,'base64');
 require(bytes.toString('base64')===packed,'canonical base64');
 const decoded=gunzipSync(bytes,{maxOutputLength:4*1024*1024});
 const source=new TextDecoder('utf-8',{fatal:true}).decode(decoded);
 require(Buffer.from(source,'utf8').equals(decoded),'UTF-8 source '+name);
 return {start,end,packed,source}
}
// Exact independent owner pair only. The caller may use the asset functions
// to integrate shared source changes on one original, with combined pins.
// Do not apply this whole-module transform to a previously changed owner.
export function composeR1245BusLandmarkModules(modules){
 const plans=Object.values(R1245BusLandmarkPins),owners=plans.map(p=>p.owner).sort();
 require(modules&&Object.keys(modules).sort().join('|')===owners.join('|'),'two exact owner modules');
 const output={},changes=[];
 for(const p of plans){
  const module=modules[p.owner];
  require(typeof module==='string'&&sha(module)===p.originalModule,'exact owner '+p.owner);
  const old=readSlot(module,p.name);
  require(sha(old.packed)===p.originalPacked,'packed parent '+p.name);
  const next=composeR1245BusLandmarkAsset(p.name,old.source);
  const after=gzipSync(Buffer.from(next,'utf8'),{level:6}).toString('base64');
  require(sha(after)===p.candidatePacked,'candidate packed hash '+p.name);
  const candidate=module.slice(0,old.start)+after+module.slice(old.end);
  const live=readSlot(candidate,p.name);
  require(live.packed===after&&live.source===next&&sha(candidate)===p.candidateModule,'candidate owner '+p.owner);
  output[p.owner]=candidate;changes.push({p,before:old.packed,after})
 }
 const rollback=next=>{
  require(next&&Object.keys(next).sort().join('|')===owners.join('|'),'two exact candidate owners');
  const restored={};
  for(const {p,before,after} of changes){
   const module=next[p.owner],s=readSlot(module,p.name);
   require(sha(module)===p.candidateModule&&s.packed===after,'rollback candidate '+p.owner);
   const back=module.slice(0,s.start)+before+module.slice(s.end);
   require(back===modules[p.owner],'exact owner inverse '+p.owner);
   restored[p.owner]=back
  }
  return restored
 };
 require(Object.entries(rollback(output)).every(([k,v])=>v===modules[k]),'exact owner inverse');
 return {modules:Object.freeze(output),rollback,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,changedAssets:2,exactInverse:true})}
}
