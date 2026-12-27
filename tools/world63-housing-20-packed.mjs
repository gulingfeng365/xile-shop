// #1060/#721 exact packaged geometry candidate. No network operation,
// no registration/rights/permission/ledger mutation and no deployment.
const extra=[{"district":"YD-XL-XLC-NW","source":"YD-XL-XLC/satellite/0003","name":"南湾区卫星城1 · 扩建片区","point":[344.8025,356.2583333333333],"i":9851,"j":11875},{"district":"YD-XL-XLC-SQ","source":"YD-XL-XLC/town/0018","name":"石桥区山居镇1 · 扩建片区","point":[319.3925,326.5883333333333],"i":9125,"j":10886},{"district":"YD-XL-XLC-D05","source":"YD-XL-XLC/satellite/0005","name":"云渡区卫星城1 · 扩建片区","point":[309.9075,361.41833333333335],"i":8854,"j":12047},{"district":"YD-XL-XLC-D06","source":"YD-XL-XLC/satellite/0006","name":"桥西区卫星城2 · 扩建片区","point":[322.4725,376.4483333333333],"i":9213,"j":12548},{"district":"YD-XL-02-D02","source":"YD-XL-02/satellite/0001","name":"栖林区卫星城1 · 扩建片区","point":[350.2275,301.0283333333333],"i":10006,"j":10034},{"district":"YD-JH-01-D04","source":"YD-JH-01/satellite/0002","name":"芦花区卫星城1 · 扩建片区","point":[516.9325,361.05833333333334],"i":14769,"j":12035},{"district":"YD-HT-01-D06","source":"YD-HT-01/satellite/0001","name":"滨晓区卫星城1 · 扩建片区","point":[305.7425,59.16833333333334],"i":8735,"j":1972},{"district":"YD-HT-01-D04","source":"YD-HT-01/satellite/0004","name":"云帆区卫星城1 · 扩建片区","point":[281.3475,26.078333333333333],"i":8038,"j":869},{"district":"YD-XL2-01-D02","source":"YD-XL2-01/satellite/0002","name":"沙丘区卫星城1 · 扩建片区","point":[247.5025,456.48833333333334],"i":7071,"j":15216},{"district":"YD-JH-01-D03","source":"YD-JH-01/satellite/0001","name":"荷岸区卫星城1 · 扩建片区","point":[497.3675,374.1983333333333],"i":14210,"j":12473},{"district":"YD-CG-01-D05","source":"YD-CG-01/satellite/0004","name":"白晨区卫星城2 · 扩建片区","point":[523.5825,107.79833333333333],"i":14959,"j":3593},{"district":"YD-JH-01-D05","source":"YD-JH-01/satellite/0004","name":"白洲区卫星城1 · 扩建片区","point":[486.5175,375.12833333333333],"i":13900,"j":12504},{"district":"YD-QL-01-D05","source":"YD-QL-01/satellite/0001","name":"晴坡区卫星城1 · 扩建片区","point":[184.3975,237.45833333333334],"i":5268,"j":7915},{"district":"YD-FY-01-D05","source":"YD-FY-01/satellite/0001","name":"禾港区卫星城1 · 扩建片区","point":[409.3425,529.4483333333334],"i":11695,"j":17648},{"district":"YD-HT-01-D03","source":"YD-HT-01/town/0021","name":"渔浦区集镇6 · 扩建片区","point":[260.2425,7.628333333333333],"i":7435,"j":254},{"district":"YD-HT-01-D05","source":"YD-HT-01/satellite/0002","name":"望潮区卫星城1 · 扩建片区","point":[282.5025,68.64833333333333],"i":8071,"j":2288},{"district":"YD-XL-XLC-DH","source":"YD-XL-XLC/town/0052","name":"东湖区工贸镇7 · 扩建片区","point":[312.2525,368.97833333333335],"i":8921,"j":12299},{"district":"YD-CG-03-D02","source":"YD-CG-03/satellite/0001","name":"渚北区卫星城1 · 扩建片区","point":[559.4575,102.99833333333333],"i":15984,"j":3433},{"district":"YD-CG-01-D03","source":"YD-CG-01/satellite/0002","name":"潮桥区卫星城1 · 扩建片区","point":[496.1075,79.44833333333334],"i":14174,"j":2648},{"district":"YD-YJ-01-D03","source":"YD-YJ-01/satellite/0001","name":"青澳区卫星城1 · 扩建片区","point":[67.6725,112.83833333333334],"i":1933,"j":3761}];
const first='YD-BC-01/satellite/0002';
// Entire 3x3 plot footprint, plus the 5x5 existing road/adjacent-works
// envelope. Only use with the original national-grid blockKey layout.
export function occupancyParameters(){
 const doors=[],roads=[];
 for(const [n,s] of extra.entries()){
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const key=10000+(s.j+dy)*20829+s.i+dx;
   for(let slot=0;slot<4;slot++)doors.push([n+1,'road-'+(key*4+slot)]);
  }
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)roads.push([n+1,10000+(s.j+dy)*20829+s.i+dx]);
 }
 return [JSON.stringify(doors),JSON.stringify(roads)];
}
const manifestName='/city2d-district-infill-manifest.js';
const serverNames=["pop-formal-local-scene-runtime.mjs","public-services-runtime.mjs","vehicle-parking-runtime.mjs","world63-initial-housing-runtime.mjs","world63-owner-rural-rights-runtime.mjs"];
const token='housing1060-v1';
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
export const sha=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
function ensure(p,msg){if(!p)throw Error(msg)}
function exactly(s,re,msg){const a=[...s.matchAll(re)];ensure(a.length===1,msg);return a[0]}
function arrayEnd(text,start){
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<text.length;i++){
  const c=text[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue}
  if(c==='"'){quoted=true;continue}
  if(c==='[')depth++;else if(c===']'&&--depth===0)return i;
 }
 throw Error('unclosed-array');
}
function parseArray(text){return JSON.parse(text.replace(/([{,]\s*)(district|source|name|point|i|j)\s*:/g,'$1"$2":'))}
function manifestArray(text){
 const start=exactly(text,/\[\{\s*"?district"?\s*:\s*"YD-BC-01-D02"\s*,\s*"?source"?\s*:\s*"YD-BC-01\/satellite\/0002"/g,'unique-infill-array').index;
 const end=arrayEnd(text,start);return {start,end,rows:parseArray(text.slice(start,end+1))};
}
function append(text,old,selected){
 const {end,rows}=manifestArray(text);ensure(JSON.stringify(rows)===JSON.stringify(old),'parent-manifest-mismatch');
 return text.slice(0,end)+','+JSON.stringify(selected).slice(1,-1)+text.slice(end);
}
function eligible(receipt){
 const keys=['unknown','occupied','population','registered','development','works'];
 ensure(receipt&&Array.isArray(receipt.rows)&&receipt.rows.length===20&&Number.isSafeInteger(receipt.worldVersion)&&receipt.worldVersion>0,'fresh-exact-20-site-occupancy-required');
 const rows=new Map();for(const row of receipt.rows){ensure(Number.isInteger(row.site)&&row.site>=1&&row.site<=20&&!rows.has(row.site)&&row.version===receipt.worldVersion&&keys.every(k=>row[k]===0||row[k]===1),'ambiguous-occupancy');rows.set(row.site,row)}
 const selected=extra.filter((_,i)=>keys.every(k=>rows.get(i+1)[k]===0));ensure(selected.length>0,'no-clear-sites');return selected;
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const dec=async b64=>new TextDecoder().decode(await new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const enc=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(out)};
const baseName=p=>p.slice(p.lastIndexOf('/')+1);
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function refs(name){return new RegExp('(?<![A-Za-z0-9_.-])'+esc(baseName(name))+'(\\?v=[^\\s"\'\x60<>)]*)?','g')}
function patchRef(text,name){
 let count=0;const value=text.replace(refs(name),(raw,query)=>{if(!query)return raw;ensure(!raw.includes('-'+token),'already-patched-cache');count++;return raw+'-'+token});return {value,count};
}
export async function composeHousing20(parts,expected,receipt){
 ensure(parts instanceof Map&&parts.size===expected.moduleCount,'module-count-drift');
 ensure(expected.moduleCount>=35&&expected.assetCount===263,'unexpected-runtime-shape');
 const selected=eligible(receipt);const originalMain=parts.get('worker.js');ensure(await sha(originalMain)===expected.mainSha,'main-parent-drift');
 const hits=[...parts].filter(([name,body])=>name!=='worker.js'&&body.includes(first)).map(([name])=>name).sort();
 ensure(JSON.stringify(hits)===JSON.stringify(serverNames),'embedded-map-module-set-drift');
 const assets=new Map();for(const m of originalMain.matchAll(pat)){ensure(!assets.has(m[1]),'duplicate-packed-asset');assets.set(m[1],{key:m[0],b64:m[2],text:null})}
 ensure(assets.size===expected.assetCount,'asset-count-drift');
 // Read full textual dependency map, retaining original compressed strings.
 for(const [name,a] of assets)if(/\.(js|mjs|html|css|json)$/.test(name))a.text=await dec(a.b64);
 const originalManifest=assets.get(manifestName)?.text;ensure(typeof originalManifest==='string'&&await sha(originalManifest)===expected.manifestSha,'manifest-parent-drift');
 const old=manifestArray(originalManifest).rows;
 ensure(old.length===233&&new Set(old.map(s=>s.district)).size===233,'original-233-anchor-mismatch');
 const occupied=new Set(old.flatMap(s=>Array.from({length:9},(_,i)=>(s.i+i%3-1)+':'+(s.j+Math.floor(i/3)-1))));
 for(const s of selected){ensure(old.some(a=>a.district===s.district&&a.source===s.source),'new-or-unknown-anchor');for(let i=0;i<9;i++){const k=(s.i+i%3-1)+':'+(s.j+Math.floor(i/3)-1);ensure(!occupied.has(k),'overlapping-geometry');occupied.add(k)}}
 const texts=new Map([[manifestName,append(originalManifest,old,selected)]]),queue=[manifestName];
 // Exact versioned import chain. A newly encountered unversioned JS
 // reference is not silently patched: the cache boundary needs review.
 for(let k=0;k<queue.length;k++){
  const target=queue[k];if(!/\.m?js$/.test(target))continue;for(const [name,a] of assets){
   if(name===target||a.text===null)continue;
   const before=texts.get(name)??a.text;const found=[...a.text.matchAll(refs(target))];
   if(!found.length)continue;
   ensure(found.every(m=>m[1]),'unversioned-dependent:'+name+':'+target);
   const changed=patchRef(before,target);
   ensure(changed.count===found.length,'reference-count-drift:'+name);
   if(!texts.has(name))queue.push(name);texts.set(name,changed.value);
  }
 }
 ensure(JSON.stringify([...texts.keys()].sort())===JSON.stringify([...expected.assetNames].sort()),'asset-dependency-closure-drift');
 const next=new Map(parts),assetChanges=[],serverChanges=[];let main=originalMain;
 for(const [name,text] of texts){
  const a=assets.get(name);ensure(await sha(a.text)===expected.assets[name],'asset-parent-drift:'+name);
  const newB64=await enc(text),now='"'+name+'":"'+newB64+'"';
  ensure(await dec(newB64)===text,'gzip-roundtrip:'+name);
  ensure(main.indexOf(a.key)===main.lastIndexOf(a.key)&&main.includes(a.key),'packed-slot-drift:'+name);
  main=main.replace(a.key,now);
  assetChanges.push({name,before:a.key,after:now,oldSha:await sha(a.text),newSha:await sha(text)});
 }
 for(const name of hits){
  const original=parts.get(name);ensure(await sha(original)===expected.servers[name],'server-parent-drift:'+name);
  const changed=append(original,old,selected);next.set(name,changed);
  const verify=manifestArray(changed).rows;ensure(JSON.stringify(verify)===JSON.stringify([...old,...selected]),'server-append-invalid');
  const {end}=manifestArray(original),encoded=','+JSON.stringify(selected).slice(1,-1);
  ensure(changed.slice(0,end)+changed.slice(end+encoded.length)===original,'server-inverse-error');
  serverChanges.push({name,oldSha:await sha(original),newSha:await sha(changed),offset:end,insert:encoded});
 }
 let inverse=main;for(const c of [...assetChanges].reverse()){ensure(inverse.includes(c.after),'asset-inverse-missing');inverse=inverse.replace(c.after,c.before)}
 ensure(inverse===originalMain,'main-inverse-error');next.set('worker.js',main);
 const allChanges=[];for(const [name,value] of next)if(value!==parts.get(name))allChanges.push(name);
 ensure(allChanges.length===serverNames.length+1,'unexpected-module-change');
 return {next,proof:{worldVersion:receipt.worldVersion,selectedSites:selected.length,oldAnchors:233,registeredUnits:0,oldMain:expected.mainSha,newMain:await sha(main),inverseMain:await sha(inverse),assetChanges:assetChanges.map(({name,oldSha,newSha})=>({name,oldSha,newSha})),serverChanges:serverChanges.map(({name,oldSha,newSha})=>({name,oldSha,newSha})),unchangedAssets:assets.size-assetChanges.length,unchangedModules:parts.size-allChanges.length},rollback:{assetChanges,serverChanges}}
}
export async function undoHousing20(next,rollback){
 const restored=new Map(next);let main=next.get('worker.js');
 for(const c of [...rollback.assetChanges].reverse()){ensure(main.includes(c.after)&&main.indexOf(c.after)===main.lastIndexOf(c.after),'ambiguous-undo-slot');main=main.replace(c.after,c.before)}
 restored.set('worker.js',main);
 for(const c of rollback.serverChanges){const text=restored.get(c.name);ensure(await sha(text)===c.newSha&&text.slice(c.offset,c.offset+c.insert.length)===c.insert,'undo-server-drift');const old=text.slice(0,c.offset)+text.slice(c.offset+c.insert.length);ensure(await sha(old)===c.oldSha,'undo-server-invalid');restored.set(c.name,old)}
 return restored;
}
