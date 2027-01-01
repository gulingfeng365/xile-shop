// R1254 actual signed service-floor area leaf; source-only, no runtime or deployment.
// Exact current map owner dependency pins; no geometry, rights, receipt or shared entry changes.
// Parent may apply the leaf and cache edge as independent slots in a jointly reviewed pack.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const actualPins=Object.freeze({
  "entry": "d099ed7ae54a5b9cb6d249f73eac88ce38618ef01382f53ef353829955e697e1",
  "entryBytes": 2895412,
  "leaf": "5f2808d962495a6efe3c5ba007882bf41df0a3c507f5267e2f7a873c8af57838",
  "area": "0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e",
  "floor": "b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db",
  "services": "647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9",
  "game": "9bfec6e4c95a246780158725c7c883de9f793ca8ec5bd02617b4f347ab1d7de6",
  "gameImport": [
    "./city2d-rebuild-counter.js?v=w63owner3-nation296-store-counter-offer-v1-building-net-room-5f2808d96249"
  ],
  "slot": [
    977769,
    986789
  ],
  "oldEncodedSha": "a1a40383084f616ff6953f50703b3746d4712b5124d2deda90a35c452473c824",
  "newSource": "013e8a8a6c331a1488669ca51f34f125a1352863b8c94df30f8c41257b879a47",
  "newBytes": 19546,
  "newEncodedSha": "447c16f740fec053c6ef5c0a7cbee991df4486797e994f8c112c3c50bd12940d",
  "gzipBytes": 7329,
  "gzipSha": "80da2e055d6f8eb09f24793a0cb7174c1de514b687bd265e863ebcbc307116c6",
  "newEntry": "43ac2a0066586733488e9a5beaa70da3688c55c9284c92c1715b55d363d2699a",
  "inverse": true,
  "roundtrip": true
});
const edits=[
  [
    "import {housingFloor} from './city2d-rebuild-housing.js?v=w63owner3-nation296';",
    "import {housingFloor} from './city2d-rebuild-housing.js?v=w63owner3-nation296';\nimport {measureFloor} from './city2d-rebuild-area.js?v=w63owner3-nation296';"
  ],
  [
    "// .actions() is used every frame and performs no I/O.",
    "// Current v1 signed service lots are equal rectangular slabs. Measure this\n// already authorized floor only, from its actual in-use rendered plan.\n// This does not inspect any other unit, scope, title or service permission.\nfunction confirmedServiceFloorArea(spec,plan,level){\n  try{\n    if(spec?.kind!=='service'||metre!==24||!Number.isSafeInteger(level)||level<1||\n       !Number.isSafeInteger(spec.levels)||spec.levels<level||spec.levels>99||\n       ![spec.frontage,spec.depth,spec.grossM2,spec.usableM2,spec.freeM2,spec.walkableM2].every(Number.isFinite)||\n       spec.frontage<=0||spec.depth<=0||spec.grossM2<=0||\n       Math.abs(spec.frontage*spec.depth*spec.levels/metre**2-spec.grossM2)>1e-6||\n       plan?.locked?.length)return null;\n    const {grossM2,usableM2,freeM2,walkableM2}=measureFloor(spec,plan,8);\n    if(![grossM2,usableM2,freeM2,walkableM2].every(Number.isFinite)||\n       grossM2<=0||usableM2<0||freeM2<0||walkableM2<0||\n       Math.abs(grossM2*spec.levels-spec.grossM2)>1e-6||\n       usableM2>grossM2+1e-6||freeM2>grossM2+1e-6||walkableM2>freeM2+1e-6||\n       usableM2>spec.usableM2+1e-6||freeM2>spec.freeM2+1e-6||walkableM2>spec.walkableM2+1e-6)return null;\n    return Object.freeze({grossM2,usableM2,walkableM2});\n  }catch{return null}\n}\n\n// .actions() is used every frame and performs no I/O."
  ],
  [
    "registry:room&&!unit?registry(b):null,targets:adjacentRooms(from)};",
    "registry:room&&!unit?registry(b):null,targets:adjacentRooms(from),\n        floorArea:!unit&&pose.spec.kind==='service'?confirmedServiceFloorArea(pose.spec,pose.plan,level):null};"
  ],
  [
    "  for(const target of targets)add('去'+target.label,()=>leave(()=>walk(target.point)));",
    "  if(!unit&&spec.kind==='service'){\n    const area=request.floorArea;\n    if(area)lines.push('本层总楼面 '+area.grossM2.toFixed(1)+' ㎡ · 净房间 '+area.usableM2.toFixed(1)+' ㎡ · 几何可步行 '+area.walkableM2.toFixed(1)+' ㎡（按当前楼层固定障碍及行人半径，非产权或公共通行许可）。');\n    else lines.push('本层面积尚未通过当前地图几何核验。');\n  }\n  for(const target of targets)add('去'+target.label,()=>leave(()=>walk(target.point)));"
  ]
];
function replaceOne(s,a,b){if(s.split(a).length!==2)throw Error('nonunique source anchor');return s.replace(a,()=>b)}
export function composeConfirmedServiceFloorArea({counter,area,floor,services}){
  for(const [k,v,expected] of [['counter',counter,actualPins.leaf],['area',area,actualPins.area],
    ['floor',floor,actualPins.floor],['services',services,actualPins.services]]){
    if(typeof v!=='string'||sha(v)!==expected)throw Error('exact current source required: '+k);
  }
  let next=counter;
  for(const [a,b] of edits)next=replaceOne(next,a,b);
  let inverse=next;
  for(const [a,b] of edits.slice().reverse())inverse=replaceOne(inverse,b,a);
  if(inverse!==counter||sha(next)!==actualPins.newSource)throw Error('exact inverse/candidate source');
  const checks={
    importOriginalMeasure:next.includes("import {measureFloor} from './city2d-rebuild-area.js?v=w63owner3-nation296'"),
    serviceOnly:next.includes("floorArea:!unit&&pose.spec.kind==='service'"),
    afterCurrent:next.indexOf("if(!current())return false;")<next.indexOf("floorArea:!unit"),
    correctMeasure:next.includes("measureFloor(spec,plan,8)"),
    noSpecialFallback:next.includes("Math.abs(spec.frontage*spec.depth*spec.levels/metre**2-spec.grossM2)>1e-6"),
    floorBounds:next.includes("walkableM2>spec.walkableM2+1e-6"),
    originalUnknownBeforeMetrics:next.indexOf("if(!r&&lines.length===1)")<next.indexOf("const area=request.floorArea"),
    originalUnitGuard:next.includes("!reply.units.includes(unit)")&&next.includes("exactGrantedDwellingArea(spec,level,unit,room)")
  };
  if(Object.values(checks).some(v=>!v))throw Error('source scope guard');
  return {source:next,sha256:sha(next),checks,anchors:edits.length};
}
function leaf(entry,key){
  const prefix=JSON.stringify(key)+':"';
  const matches=entry.split(prefix);
  if(matches.length!==2)throw Error('nonunique existing leaf '+key);
  const start=matches[0].length+prefix.length;
  const end=entry.indexOf('"',start),encoded=entry.slice(start,end);
  if(!/^[A-Za-z0-9+/=]+$/.test(encoded))throw Error('invalid original encoded slot');
  const source=gunzipSync(Buffer.from(encoded,'base64')).toString('utf8');
  return {start,end,encoded,source};
}
// Only yields an actual baseline replacement slot. The final shared owner
// is the unified release coordinator's responsibility; never independently deploy.
export function serviceFloorAreaLeafPackEdit(entry){
  if(sha(entry)!==actualPins.entry)throw Error('exact R1254 owner required');
  const a=leaf(entry,'/city2d-rebuild-counter.js');
  if(a.start!==actualPins.slot[0]||a.end!==actualPins.slot[1]||sha(a.encoded)!==actualPins.oldEncodedSha)
    throw Error('exact current counter slot required');
  const result=composeConfirmedServiceFloorArea({counter:a.source,
    area:leaf(entry,'/city2d-rebuild-area.js').source,
    floor:leaf(entry,'/city2d-rebuild-floor.js').source,
    services:leaf(entry,'/city2d-rebuild-services.js').source});
  const encoded=gzipSync(Buffer.from(result.source,'utf8'),{level:9}).toString('base64');
  if(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')!==result.source)
    throw Error('gzip roundtrip');
  const next=entry.slice(0,a.start)+encoded+entry.slice(a.end);
  const inverse=next.slice(0,a.start)+a.encoded+next.slice(a.start+encoded.length);
  if(inverse!==entry)throw Error('owner exact inverse');
  return {start:a.start,end:a.end,originalSha:sha(a.encoded),replacement:encoded,
    leafSha:result.sha256,encodedSha:sha(encoded),candidateEntrySha:sha(next),checks:result.checks};
}
// Cache-only edge; coordinator must explicitly re-pin a jointly modified game.
export function serviceFloorAreaGameCache(game,expectedSha=actualPins.game){
  if(sha(game)!==expectedSha)throw Error('exact approved game source required');
  const before=actualPins.gameImport[0],after=before+'-service-floor-'+actualPins.newSource.slice(0,12);
  const source=replaceOne(game,before,after);
  if(replaceOne(source,after,before)!==game)throw Error('cache inverse');
  return {source,sha256:sha(source),before,after};
}
