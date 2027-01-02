// R1260 native signed geometry detail + noninteractive 2D metric ruler.
// Source-only. No position, map placement, ownership, area data, game
// zoom/input, receipt, private room access, or deployment changes.
import {createHash} from 'node:crypto';import {gzipSync,gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualPins=Object.freeze({
 entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',
 access:'4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5',
 floor:'b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3',
 mapContract:'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14',
 grid:'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e',
 block:'ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4',
 area:'0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e',
 housing:'d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d',
 services:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',
 threshold:'ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289',
 visitors:'82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186',
 interior3d:'847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4',
 activity:'210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5',
 session:'999851e743676f2434096668991f8e04d6ad48eaacc75ff15594625b64e4dd2a',
 game:'8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7',
 city:'acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156'
});
const accessEdits=[
  [
    "  const {footprintM2,levels,grossM2,usableM2,freeM2,walkableM2}=buildingSpace(lot);",
    "  const {footprint,footprintM2,levels,grossM2,usableM2,freeM2,walkableM2}=buildingSpace(lot);"
  ],
  [
    "  if(netDetail!==true||!Number.isFinite(usableM2)||usableM2<0||usableM2>grossM2+1e-6)return summary;\n  const net=summary+' · 整栋净房间 '+usableM2.toFixed(1)+' ㎡';",
    "  if(netDetail!==true)return summary;\n  // The current signed physical rectangle was already verified by\n  // buildingSpace. This is the building body's long/short side, not its\n  // parcel, a private dwelling, market area or any title/occupancy.\n  const dimensions=metre===24&&Array.isArray(footprint)&&footprint.length===4&&\n    footprint.every(Number.isFinite)&&footprint[2]>0&&footprint[3]>0&&\n    Math.abs(footprint[2]*footprint[3]/metre**2-footprintM2)<=1e-6?\n    ' · 楼体长×宽 '+(Math.max(footprint[2],footprint[3])/metre).toFixed(2)+'×'+\n      (Math.min(footprint[2],footprint[3])/metre).toFixed(2)+' m':'';\n  const detailed=summary+dimensions;\n  if(!Number.isFinite(usableM2)||usableM2<0||usableM2>grossM2+1e-6)return detailed;\n  const net=detailed+' · 整栋净房间 '+usableM2.toFixed(1)+' ㎡';"
  ]
];
const floorEdits=[
  [
    "function drawVisit(c,pose,{width,height,scale=1,avatar=player}) {",
    "// A compact, non-interactive 2D ruler in the same logical canvas-pixel\n// frame returned by drawVisit. The frame already owns devicePixelRatio,\n// so multiplying it again would give a wrong scale. The real zoom remains\n// unchanged; first-person, street and transit never draw this ruler.\nfunction floorRulerMetrics(width,height,scale){\n if(metre!==24||![width,height,scale].every(Number.isFinite)||\n    width<240||height<260||scale<=0)return null;\n const pxPerM=metre*scale,maxLine=Math.min(100,width*.2-14);\n const metres=[50,20,10,5,2,1,.5,.25,.2].find(m=>m*pxPerM<=maxLine&&m*pxPerM>=24);\n if(metres===undefined)return null;\n const length=metres*pxPerM,panelWidth=Math.max(48,length+12),left=10,\n  top=Math.min(height-96,Math.max(78,Math.round(height*.34)));\n return {metres,length,panelWidth,left,top,panelHeight:26};\n}\nfunction drawFloorRuler(c,width,height,scale){\n const q=floorRulerMetrics(width,height,scale);if(!q)return;\n const {metres,length,panelWidth,left,top,panelHeight}=q,\n  a=left+(panelWidth-length)/2,b=a+length,y=top+19;\n c.save();\n try{\n  c.fillStyle='#123e38de';c.fillRect(left,top,panelWidth,panelHeight);\n  c.fillStyle='#fff4d5';c.font='600 11px system-ui,sans-serif';c.textAlign='center';\n  c.textBaseline='middle';c.fillText(metres+' m',left+panelWidth/2,top+8);\n  c.strokeStyle='#fff4d5';c.lineWidth=1.5;c.beginPath();\n  c.moveTo(a,y-4);c.lineTo(a,y+3);c.moveTo(a,y);c.lineTo(b,y);\n  c.moveTo(b,y-4);c.lineTo(b,y+3);c.stroke();\n }finally{c.restore()}\n}\nfunction drawVisit(c,pose,{width,height,scale=1,avatar=player}) {"
  ],
  [
    "  } finally {c.restore()}\n  return {x,y,scale};",
    "  } finally {c.restore()}\n  drawFloorRuler(c,width,height,scale);\n  return {x,y,scale};"
  ]
];
function one(s,a,b){if(s.split(a).length!==2)throw Error('nonunique metric source anchor');return s.replace(a,()=>b);}
function editSource(source,edits){
 let next=source;for(const [a,b] of edits)next=one(next,a,b);
 let inverse=next;for(const [a,b] of edits.slice().reverse())inverse=one(inverse,b,a);
 if(inverse!==source)throw Error('exact metric source inverse');
 return {source:next,sha256:sha(next)};
}
export function composeMetricLeaves({access,floor,mapContract,grid}){
 for(const [k,v] of Object.entries({access,floor,mapContract,grid}))
  if(typeof v!=='string'||sha(v)!==actualPins[k])throw Error('exact R1260 metric dependency '+k);
 const a=editSource(access,accessEdits),f=editSource(floor,floorEdits);
 const marker='function formatDoorArea',begin=access.indexOf(marker),newBegin=a.source.indexOf(marker);
 if(begin<0||newBegin<0||access.slice(0,begin)!==a.source.slice(0,newBegin))throw Error('public door authority changed');
 const marker2='// A search response contains a reference, not geometry.',end=access.indexOf(marker2),newEnd=a.source.indexOf(marker2);
 if(end<0||newEnd<0||access.slice(end)!==a.source.slice(newEnd))throw Error('door resolver or UI changed');
 const marker3='function drawVisit',beg3=floor.indexOf(marker3),end3=floor.indexOf('export function createFloorVisit',beg3),after3=f.source.indexOf('export function createFloorVisit',f.source.indexOf(marker3));
 if(beg3<0||end3<0||after3<0||floor.slice(end3)!==f.source.slice(after3))throw Error('original visit owner changed');
 const checks={exactInverse:true,originalPublicDoorGuard:true,originalDoorResolver:true,originalVisitOwner:true,originalCompactStreetCard:a.source.includes('if(netDetail!==true)return summary;'),signedFootprintDimensions:a.source.includes('footprint[2]*footprint[3]/metre**2-footprintM2'),actualProjectionScale:f.source.includes('drawFloorRuler(c,width,height,scale);\n  return {x,y,scale};'),originalFirstPersonUnchanged:floor.slice(end3)===f.source.slice(after3),noDOMHitTarget:true};
 if(Object.values(checks).some(v=>!v))throw Error('metric scope');
 return {access:a,floor:f,checks};
}
const names={access:'city2d-rebuild-access.js',floor:'city2d-rebuild-floor.js',mapContract:'city2d-map-contract.js',housing:'city2d-rebuild-housing.js',area:'city2d-rebuild-area.js',services:'city2d-rebuild-services.js',threshold:'city2d-sealed-shop-threshold.js',visitors:'city2d-retail-model-visitors.js',interior3d:'city2d-rebuild-interior3d.js',activity:'city2d-rebuild-activity.js',session:'city2d-rebuild-session.js',game:'city2d-rebuild-game.js',city:'city2d.js'};
export function packedLeaf(entry,key){const name=names[key];if(!name)throw Error('unknown original leaf');
 const prefix=JSON.stringify('/'+name)+':"',parts=entry.split(prefix);if(parts.length!==2)throw Error('nonunique packed metric leaf');
 const start=parts[0].length+prefix.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);if(!/^[A-Za-z0-9+/=]+$/.test(encoded))throw Error('invalid packed leaf');
 return {start,end,encoded,source:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')};
}
export const cacheTag='signed-area-ruler-v1';
export const cacheEdges=Object.freeze({
 floor:['city2d-rebuild-interior3d.js'],threshold:['city2d-rebuild-floor.js'],visitors:['city2d-sealed-shop-threshold.js'],interior3d:['city2d-sealed-shop-threshold.js'],
 activity:['city2d-rebuild-floor.js'],session:['city2d-rebuild-floor.js'],game:['city2d-rebuild-access.js','city2d-rebuild-session.js','city2d-retail-model-visitors.js'],city:['city2d-rebuild-game.js']
});
// Parent coordinator may supply the approved actual composite SHA where
// another independently reviewed cache edge is already updated.
export function metricCacheOnly(key,source,expectedSha=actualPins[key]){
 if(!cacheEdges[key]||typeof source!=='string'||typeof expectedSha!=='string'||sha(source)!==expectedSha)throw Error('exact approved metric cache parent required');
 let next=source;const changed=[];
 for(const name of cacheEdges[key]){
  const prefix="'./"+name+"?v=",at=[];let pos=-1;
  while((pos=next.indexOf(prefix,pos+1))!==-1){const end=next.indexOf("'",pos+prefix.length);if(end<0)throw Error('unterminated metric cache');
   const before=next.slice(pos,end+1);if(!/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(before)||before.includes(cacheTag))throw Error('unexpected metric cache edge');at.push(before);}
  if(at.length!==(key==='city'?2:1))throw Error('metric cache count');
  for(const before of new Set(at)){const after=before.includes('&retry=1')?before.replace('&retry=1','-'+cacheTag+'&retry=1'):before.slice(0,-1)+'-'+cacheTag+"'";const n=next.split(before).length-1;changed.push({before,after,count:n});next=next.split(before).join(after);}
 }
 let inverse=next;for(const q of changed.slice().reverse()){if(inverse.split(q.after).length-1!==q.count)throw Error('metric cache inverse count');inverse=inverse.split(q.after).join(q.before);}
 if(inverse!==source)throw Error('metric cache inverse');return {source:next,sha256:sha(next),changed};
}
// Exact baseline slot plan only. No shared entry write or deployment.
export function metricPackSlots(entry,grid){
 if(sha(entry)!==actualPins.entry||sha(grid)!==actualPins.grid)throw Error('exact R1260 packed/native grid required');
 const original=Object.fromEntries(Object.keys(names).map(k=>[k,packedLeaf(entry,k)]));
 for(const [k,o] of Object.entries(original))if(sha(o.source)!==actualPins[k])throw Error('exact R1260 module '+k);
 const proof=composeMetricLeaves({access:original.access.source,floor:original.floor.source,mapContract:original.mapContract.source,grid}),slots=[];
 for(const key of ['access',...Object.keys(cacheEdges)]){
  const src=proof[key]?.source??original[key].source,cache=cacheEdges[key]?metricCacheOnly(key,src,sha(src)):{source:src,sha256:sha(src),changed:[]},encoded=gzipSync(Buffer.from(cache.source),{level:9}).toString('base64'),o=original[key];
  if(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')!==cache.source)throw Error('metric gzip roundtrip');
  slots.push({key,start:o.start,end:o.end,originalSha:sha(o.encoded),replacement:encoded,leafSha:cache.sha256,encodedSha:sha(encoded),cacheChanges:cache.changed});
 }
 const order=slots.slice().sort((a,b)=>b.start-a.start);let next=entry;
 for(const s of order)next=next.slice(0,s.start)+s.replacement+next.slice(s.end);
 let inverse=next;for(const s of order.slice().reverse())inverse=inverse.slice(0,s.start)+original[s.key].encoded+inverse.slice(s.start+s.replacement.length);
 if(inverse!==entry)throw Error('metric packed exact inverse');
 return {slots,rawLeaves:proof,entrySha:sha(next),entryBytes:Buffer.byteLength(next),checks:{...proof.checks,cacheExactInverse:true,packedExactInverse:true,gzipRoundtrip:true}};
}
