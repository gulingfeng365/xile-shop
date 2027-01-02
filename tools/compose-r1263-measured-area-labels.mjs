// R1263 verified public area label and dimensions only (source-only, portable Web gzip).
// Never changes original map geometry, measurement math, rights, data, position or business owners.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
export const exactR1263=Object.freeze({
 versionId:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deploymentId:'ea276459-809b-482b-b8ab-b68c22863c9c',
 scriptEtag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81',mainModule:'world63-map296-entry.mjs',entry:'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',
 roster:'db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158',frame:'0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8',
 frameBytes:36913936,bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86'
});
export const assetPins=Object.freeze({
  "city2d-rebuild-access.js": "4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5",
  "city2d-rebuild-game.js": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
  "city2d.js": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72"
});
export const preserveA=Object.freeze({
 'city2d-map-contract.js':'0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14',
 'city2d-rebuild-counter.js':'013e8a8a6c331a1488669ca51f34f125a1352863b8c94df30f8c41257b879a47',
 'city2d-rebuild-area.js':'0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e',
 'city2d-formal-local-scene-overlay.js':'d95724bdc1a6383d5739ea76f3541961cd0f21d985dc2989cc6566851362acd7',
 'city2d-rebuild-guide.js':'c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037',
 'city2d-rebuild-link-game.js':'483e143f9514136ffe58132e83988f51fe3e078ac1e04945303fe49c4c4c3091',
 'city2d-rebuild-link-guide.js':'6166c293d1a09ff81111ad07ca5c71e879a19f7558a379ce486ae7436b000a76',
 'city2d-rebuild-metro-atlas.js':'cbacd9a910462ef45ea87dd9a31395a365dc2372e2d59f10d74ed65fb37a3e13'
});
export const expectedR1263AreaLabels=Object.freeze({"entry":"f4a272ff05a73e306895464d4e6af4c9cda1051d58c5fec3223cbee230a752aa","entryBytes":2918812,"roster":"7a47d1c3148e075b9a4c929459e1aeb36f45df38af42c536c9030ab2d8193155","frame":"084f9f2dda9abb72f037d8cf9203029051dc95a21d37f4d017c86b3db0828555","frameBytes":36914792});
const fixed=Object.freeze({
 'worker.js':'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',
 'world63-map296-runtime.mjs':'bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562',
 'pop-formal-current-activity-scene-readout-runtime.mjs':'5d5b8a8dbd11cf14b742dd1caa853a58ab4f7d9e7fc9d2150f0c9b0fa7933351',
 'world63-statistics-runtime.mjs':'9ff4f94c1f3d64af8a67ef36780d60ee31776ce26545b0fb9e77d643f40902e7',
 'pop-formal-income-runtime.mjs':'15554792b576aa5178029ab3e5913d3d3c18d3711a4365ac1328c68dc4323cc4',
 'pop-formal-workforce-capacity-runtime.mjs':'b34eeb8410c666cf057b19bbb26d00a358e6048d556a8aed47cb25b8160aeb16'
});
export const accessEdits=Object.freeze([
  {
    "old": "const {footprintM2,levels,grossM2,usableM2,freeM2,walkableM2}=buildingSpace(lot);",
    "replacement": "const {footprint,footprintM2,levels,grossM2,usableM2,freeM2,walkableM2}=buildingSpace(lot);"
  },
  {
    "old": "  const summary='占地 '+footprintM2.toFixed(1)+' ㎡ · '+levels+' 层 · 总楼面 '+grossM2.toFixed(1)+' ㎡';\n  // The old official street card remains byte-identical for #2224. Finder's\n  // explicit detail may add the already signed aggregate of clear rooms,\n  // never one private unit, a leaseable area or a title/occupancy claim.\n  if(netDetail!==true||!Number.isFinite(usableM2)||usableM2<0||usableM2>grossM2+1e-6)return summary;",
    "replacement": "  // A building footprint is not the whole plot of land, nor a title.\n  // Retain the verified current outer rectangle in its actual E-W/N-S\n  // orientation and identify its signed design, not the name of an operator.\n  const dimensions=Array.isArray(footprint)&&footprint.length===4&&footprint.every(Number.isFinite)&&\n    footprint[2]>0&&footprint[3]>0?\n    '约 '+(footprint[2]/metre).toFixed(2)+' × '+(footprint[3]/metre).toFixed(2)+' 米':'未知';\n  const homes={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};\n  const kind=lot.spec.kind==='housing'&&Object.hasOwn(homes,lot.spec.type)?homes[lot.spec.type]:\n    lot.spec.kind==='service'&&typeof lot.spec.label==='string'&&lot.spec.label.trim()&&lot.spec.label.length<=80?lot.spec.label:'未知';\n  const summary='建筑基底面积 '+footprintM2.toFixed(1)+' ㎡（非用地或产权面积） · 外轮廓东西×南北 '+dimensions+\n    ' · 当前地图设计类型 '+kind+' · '+levels+' 层 · 总楼面 '+grossM2.toFixed(1)+' ㎡';\n  // Finder's explicit detail may add only the already signed aggregate\n  // of rooms, never a private unit, leaseable area or title/occupancy claim.\n  if(netDetail!==true)return summary;\n  if(!Number.isFinite(usableM2)||usableM2<0||usableM2>grossM2+1e-6)return summary+' · 整栋净房间 未知';"
  },
  {
    "old": "return net+'（地图净面积，非产权面积）';",
    "replacement": "return net+' · 几何可步行 未知（地图净面积，非产权面积）';"
  }
].map(Object.freeze));
export const cityEdits=Object.freeze([
  {
    "old": "   const area=known?' · 占地 '+(metresFor(physical[2])*metresFor(physical[3])).toFixed(1)+' ㎡ · 总楼面 '+lot.spec.grossM2.toFixed(1)+' ㎡':'';",
    "replacement": "   const homes={detached:'独立住宅',lowrise:'低层住宅',midrise:'多层公寓',tower:'高层公寓'};\n   const area=known?' · 建筑基底面积 '+(metresFor(physical[2])*metresFor(physical[3])).toFixed(1)+\n    ' ㎡（非用地或产权面积） · 外轮廓东西×南北 约 '+metresFor(physical[2]).toFixed(2)+' × '+metresFor(physical[3]).toFixed(2)+' 米 · 当前地图设计类型 '+\n    (Object.hasOwn(homes,lot.spec.type)?homes[lot.spec.type]:'未知')+' · '+lot.spec.levels+' 层 · 总楼面 '+lot.spec.grossM2.toFixed(1)+' ㎡':' · 建筑面积待核实';"
  }
].map(Object.freeze));

function replaceExact(s,edits){const spans=edits.map(p=>{const at=s.indexOf(p.old);ck(at>=0&&s.lastIndexOf(p.old)===at,'unique original source anchor');return {...p,at,end:at+p.old.length}}).sort((a,b)=>b.at-a.at);let out=s;for(const p of spans)out=out.slice(0,p.at)+p.replacement+out.slice(p.end);let reverse=out;for(const p of spans.slice().reverse()){ck(reverse.slice(p.at,p.at+p.replacement.length)===p.replacement,'exact replacement');reverse=reverse.slice(0,p.at)+p.old+reverse.slice(p.at+p.replacement.length)}ck(reverse===s,'exact source inverse');return{source:out,spans}}
const gzipDecode=async s=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const gzipEncode=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let o='';for(let i=0;i<b.length;i+=16384)o+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(o)};
const cacheEdges=[['city2d-rebuild-game.js','city2d-rebuild-access.js',1],['city2d.js','city2d-rebuild-game.js',2]];
function slot(e,n){const anchor=JSON.stringify('/'+n)+':"',i=e.indexOf(anchor);ck(i>=0&&e.lastIndexOf(anchor)===i,'unique packed asset '+n);const start=i+anchor.length,end=e.indexOf('"',start),packed=e.slice(start,end);return{start,end,packed}}
function stamp(s,n,tag,count){const prefix="'./"+n+'?v=';let out=s,a=0,found=0;const edits=[];while((a=out.indexOf(prefix,a))>=0){const end=out.indexOf("'",a+prefix.length),old=out.slice(a+prefix.length,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(old)&&!old.includes(tag),'cache anchor '+n);const replacement=old.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r);const at=a+prefix.length;edits.push({at,old,replacement});out=out.slice(0,at)+replacement+out.slice(end);a=at+replacement.length+1;found++}ck(found===count,'exact cache edge '+n);let inverse=out;for(const e of edits.reverse()){ck(inverse.slice(e.at,e.at+e.replacement.length)===e.replacement,'cache inverse span');inverse=inverse.slice(0,e.at)+e.old+inverse.slice(e.at+e.replacement.length)}ck(inverse===s,'cache preserves all original A source');return out}
export async function stageR1263AreaLabelsEntry(entry){
 ck(await sha(entry)===exactR1263.entry,'exact live R1263 A entry');const original={};for(const [n,h] of Object.entries(assetPins)){const q=slot(entry,n),raw=await gzipDecode(q.packed);ck(await sha(raw)===h,'exact A leaf '+n);original[n]={...q,raw}}
 for(const [n,h] of Object.entries(preserveA))ck(await sha(await gzipDecode(slot(entry,n).packed))===h,'original A semantic leaf '+n);
 const changed=Object.fromEntries(Object.entries(original).map(([n,q])=>[n,q.raw]));
 const q=replaceExact(changed['city2d-rebuild-access.js'],accessEdits);changed['city2d-rebuild-access.js']=q.source;
 const c=replaceExact(changed['city2d.js'],cityEdits);changed['city2d.js']=c.source;
 ck(await sha(q.source)==='a6c3bceb5499ab2bc145bfb6afe08bca00ef3ad53239326eef34116c544844e5','exact public measured area label');
 const tag='r1263-area-labels-a6c3bceb5499';for(const [p,c,k] of cacheEdges)changed[p]=stamp(changed[p],c,tag,k);
 const edits=[];for(const [n,x] of Object.entries(original)){const replacement=await gzipEncode(changed[n]);ck(await gzipDecode(replacement)===changed[n],'exact gzip readback');edits.push({...x,n,replacement,originalSHA:await sha(x.raw),candidateSHA:await sha(changed[n]),packedSHA:await sha(replacement)})}edits.sort((a,b)=>b.start-a.start);
 let out=entry;for(const v of edits)out=out.slice(0,v.start)+v.replacement+out.slice(v.end);
 let inverse=out;for(const v of edits.slice().reverse()){ck(inverse.slice(v.start,v.start+v.replacement.length)===v.replacement,'packed inverse span');inverse=inverse.slice(0,v.start)+v.packed+inverse.slice(v.start+v.replacement.length)}ck(inverse===entry,'complete entry inverse');
 for(const [n,h] of Object.entries(preserveA))ck(slot(out,n).packed===slot(entry,n).packed&&await sha(await gzipDecode(slot(out,n).packed))===h,'unchanged A leaf bytes '+n);
 for(const v of edits)ck(await gzipDecode(slot(out,v.n).packed)===changed[v.n],'actual candidate leaf '+v.n);


 ck(await sha(out)===expectedR1263AreaLabels.entry&&enc.encode(out).length===expectedR1263AreaLabels.entryBytes,'exact area-label candidate entry');
 return{entry:out,changed,evidence:{sourceOnly:true,mayDeploy:false,officialAcceptance:false,actualFormalMapChanged:false,roadGeometryChanged:false,parkingRightsChanged:false,allA8Preserved:true,measurementMathChanged:false,publicDoorOnly:true,positionAuthorityChanged:false,originalEntry:exactR1263.entry,candidateEntry:await sha(out),candidateEntryBytes:enc.encode(out).length,tag,packedInverse:true,assets:edits.map(({n,start,end,originalSHA,candidateSHA,packedSHA})=>({name:n,start,end,originalSHA,candidateSHA,packedSHA}))}}
}
const rows=async modules=>{const out=[];for(const name of [...modules.keys()].sort()){const b=enc.encode(modules.get(name));out.push({name,bytes:b.length,sha:await sha(b)})}return out};
const frame=async(modules,roster)=>{const total=roster.reduce((n,q)=>n+enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n').length+q.bytes,0),buf=new Uint8Array(total);let at=0;for(const q of roster){const h=enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n'),b=enc.encode(modules.get(q.name));buf.set(h,at);at+=h.length;buf.set(b,at);at+=b.length}return{sha:await sha(buf),bytes:total}};
export async function prepareR1263AreaLabels({originalModules,observed}){
 const p=exactR1263;ck(originalModules instanceof Map&&observed?.versionId===p.versionId&&observed?.deploymentId===p.deploymentId&&observed?.mainModule===p.mainModule&&observed?.scriptEtag===p.scriptEtag&&observed?.percentage===100&&observed?.bindingCount===p.bindingCount&&observed?.bindingDigest===p.bindingDigest&&observed?.settingsDigest===p.settingsDigest&&observed?.runtimeDigest===p.runtimeDigest&&observed?.keepOriginalAssets===true,'exact actual release metadata required');
 const modules=new Map(originalModules),original=await rows(modules);ck(original.length===72&&await sha(JSON.stringify(original)+'\n')===p.roster,'actual full roster');const originalFrame=await frame(modules,original);ck(originalFrame.sha===p.frame&&originalFrame.bytes===p.frameBytes,'actual full original frame');
 for(const [n,h] of Object.entries(fixed))ck(original.find(q=>q.name===n)?.sha===h,'original unchanged owner '+n);
 const stage=await stageR1263AreaLabelsEntry(modules.get(p.mainModule));modules.set(p.mainModule,stage.entry);
 const candidate=await rows(modules),changed=candidate.filter((q,i)=>q.sha!==original[i].sha);ck(changed.length===1&&changed[0].name===p.mainModule,'one exact changed module');
 const proof={...stage.evidence,originalFrame,originalRoster:original,candidateRoster:candidate,candidateRosterSHA:await sha(JSON.stringify(candidate)+'\n'),candidateFrame:await frame(modules,candidate),changed};


 ck(proof.candidateRosterSHA===expectedR1263AreaLabels.roster&&proof.candidateFrame.sha===expectedR1263AreaLabels.frame&&proof.candidateFrame.bytes===expectedR1263AreaLabels.frameBytes,'exact full candidate frame');
 return{modules,proof}
}
