// Static source-only native bridge wet-mask parity; no geometry or position/route/permission change.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s)),x=>x.toString(16).padStart(2,'0')).join(''),ck=(x,m)=>{if(!x)throw Error(m)};
export const expectedWetMask=Object.freeze({"entry":"0844e6b843b994ad1e5696e15c144faaff042ec95bab91e22e6fd15ec283717e","bytes":2918616,"roster":"8c39ab53d0c625c91056fd401ef6588a68b5a0fe18a70bd41dc364f5b5814c91","frame":"acf6aef2bb38051e6c3521e5a476f3e87681160c8daa57da2fac2edf6589cf5a","framed":36914596});
const originalEntry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d';
const pins=Object.freeze({'city2d-rebuild-exterior.js':'968b2056316d8ed76b7e41698e43a25bb6f250698e56f336db942bb1c453a071','city2d-rebuild-world.js':'a1418bcc44ccd575f85cdc9bdcec63d2e456a771991d62b18727c9c16f701e45','city2d-rebuild-session.js':'bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b','city2d-rebuild-game.js':'83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b','city2d.js':'02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72'});
export const wetMaskEdits={
  "city2d-rebuild-exterior.js": [
    {
      "old": "function channels(c,bounds,segments,local) {",
      "replacement": "// Reuse the signed, deck-subtracted wet rectangles already consumed by\n// collision and the eye view. This is only the top-down surface material.\nfunction paintVerifiedBridgeWet(c,bounds,segments,local,bridgeWet) {\n  if(!Array.isArray(bridgeWet)||!bridgeWet.length||bridgeWet.some(r=>!Array.isArray(r)||r.length!==4||!r.every(Number.isFinite)||r[2]<=0||r[3]<=0))return;\n  c.save();\n  try {\n    c.beginPath();\n    for(const r of bridgeWet)c.rect(...local(r));\n    c.fillStyle='#589ba9';c.fill();\n    // Preserve global ripple phase and original deck/shore shape. The\n    // decorative bank colours remain underneath; only wet pixels repaint.\n    c.clip();channels(c,bounds,segments,local,true);\n  } finally {c.restore()}\n}\n\n\nfunction channels(c,bounds,segments,local,waterOnly=false) {"
    },
    {
      "old": "    for(const [extra,color] of [[17,'#87a66f'],[10,'#b7b98b'],[4,'#c9d3ae'],[0,'#589ba9'],[-6,'#68b3ba']])",
      "replacement": "    for(const [extra,color] of (waterOnly?[[0,'#589ba9'],[-6,'#68b3ba']]:[[17,'#87a66f'],[10,'#b7b98b'],[4,'#c9d3ae'],[0,'#589ba9'],[-6,'#68b3ba']]))"
    },
    {
      "old": "walkwayTransitions=[],flat=false}) {",
      "replacement": "walkwayTransitions=[],bridgeWet=null,flat=false}) {"
    },
    {
      "old": "    for(const lot of lots) {\n      for(const [i,r] of lot.bays.entries())",
      "replacement": "    // The approximate channel artwork must not hide the measured wet\n    // road/footway margin. Actual lot and station overlays remain in place.\n    paintVerifiedBridgeWet(c,bounds,visible,local,bridgeWet);\n    for(const lot of lots) {\n      for(const [i,r] of lot.bays.entries())"
    }
  ],
  "city2d-rebuild-world.js": [
    {
      "old": "drawRebuildExterior(c,{bounds,blocks,segments:streetsAt.segments,walkwayTransitions:getTransitions(),flat});",
      "replacement": "drawRebuildExterior(c,{bounds,blocks,segments:streetsAt.segments,walkwayTransitions:getTransitions(),bridgeWet,flat});"
    }
  ]
};
const edges=[['city2d-rebuild-world.js','city2d-rebuild-exterior.js',1],['city2d-rebuild-session.js','city2d-rebuild-world.js',1],['city2d-rebuild-game.js','city2d-rebuild-session.js',1],['city2d.js','city2d-rebuild-game.js',2]];
function exact(s,edits){const q=edits.map(e=>{const at=s.indexOf(e.old);ck(at>=0&&s.lastIndexOf(e.old)===at,'unique exact wet anchor');return{...e,at,end:at+e.old.length}}).sort((a,b)=>b.at-a.at);let out=s;for(const e of q)out=out.slice(0,e.at)+e.replacement+out.slice(e.end);let back=out;for(const e of q.slice().reverse()){ck(back.slice(e.at,e.at+e.replacement.length)===e.replacement,'exact inverse span');back=back.slice(0,e.at)+e.old+back.slice(e.at+e.replacement.length)}ck(back===s,'exact inverse');return{out,q}}
const unzip=async s=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(s),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const zip=async s=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=16384)b+=String.fromCharCode(...a.slice(i,i+16384));return btoa(b)};
function slot(s,n){const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique packed slot '+n);const start=i+k.length,end=s.indexOf('"',start);return{start,end,packed:s.slice(start,end)}}
function stamp(s,n,tag,count){let out=s,a=0,found=0,spans=[];const prefix="'./"+n+"?v=";while((a=out.indexOf(prefix,a))>=0){const at=a+prefix.length,e=out.indexOf("'",at),old=out.slice(at,e);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(old)&&!old.includes(tag),'cache edge');const replacement=old.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r);spans.push({at,old,replacement});out=out.slice(0,at)+replacement+out.slice(e);a=at+replacement.length+1;found++}ck(found===count,'exact cache edge '+n);let back=out;for(const q of spans.reverse()){ck(back.slice(q.at,q.at+q.replacement.length)===q.replacement,'cache inverse');back=back.slice(0,q.at)+q.old+back.slice(q.at+q.replacement.length)}ck(back===s,'exact cache inverse');return out}
export async function stageR1263NativeBridgeWetMask(entry,{priorOrdinaryPlanRaw}={}){
 ck(await sha(entry)===originalEntry,'exact R1263 modern entry');const originals={},changed={};for(const [n,h] of Object.entries(pins)){const p=slot(entry,n),raw=await unzip(p.packed);ck(await sha(raw)===h,'exact original leaf '+n);originals[n]={...p,raw};changed[n]=raw}
 const nativeLinks=await unzip(slot(entry,'city2d-rebuild-links.js').packed);ck(await sha(nativeLinks)==='ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8','exact signed wet source');const nativeSpan=nativeLinks.slice(nativeLinks.indexOf('export const channelHalf'),nativeLinks.indexOf('// XY in'));ck(await sha(nativeSpan)==='632a71fc9da6cd9e5309a1bb15d1f10564707ce8ec0cd18a48c3c628337bc796','exact native wet geometry helper');
 const semantic={};for(const [n,edits] of Object.entries(wetMaskEdits)){const q=exact(changed[n],edits);changed[n]=q.out;semantic[n]=q.q}
 let compatibility=null;
 if(priorOrdinaryPlanRaw!==undefined){ck(await sha(priorOrdinaryPlanRaw)==='7e0a28ad8790b51b1577ed4978aba949a3b84a2d52aafd48fe954f1caf7b4577','exact #2817/#2832 ordinary plan source');const p=JSON.parse(typeof priorOrdinaryPlanRaw==='string'?priorOrdinaryPlanRaw:dec.decode(priorOrdinaryPlanRaw)),rows=p.owners.find(x=>x.name==='world63-map296-entry.mjs').slots;compatibility=[];
  for(const [n,q] of Object.entries(semantic)){const r=rows.find(x=>x.name===n),s=originals[n].raw;let oldWide=s;
   const prior=[...r.edits].sort((a,b)=>b.start-a.start);
   for(const e of prior){ck(s.slice(e.start,e.end)===e.old,'exact independent older span');oldWide=oldWide.slice(0,e.start)+e.replacement+oldWide.slice(e.end)}
   ck(await sha(oldWide)===r.newRawSHA,'original #2832 inherited leaf');
   const disjoint=prior.every(a=>q.every(b=>a.end<=b.at||b.end<=a.start));ck(disjoint,'no common semantic interval');
   let all=s;for(const e of [...prior,...q.map(x=>({start:x.at,end:x.end,old:x.old,replacement:x.replacement}))].sort((a,b)=>b.start-a.start))all=all.slice(0,e.start)+e.replacement+all.slice(e.end);
   const after=exact(oldWide,wetMaskEdits[n]);ck(after.out===all,'exact both source orders');compatibility.push({name:n,oldWideSHA:r.newRawSHA,combinedSemanticSHA:await sha(all),olderSpans:prior.length,newSpans:q.length,disjoint:true,exactInverse:true});
  }
 }
 const tag='r1263-wet-mask-'+(await sha(changed['city2d-rebuild-exterior.js'])).slice(0,12);for(const [p,c,k] of edges)changed[p]=stamp(changed[p],c,tag,k);
 const packed=[];for(const [n,x] of Object.entries(originals)){const replacement=await zip(changed[n]);ck(await unzip(replacement)===changed[n],'packed readback');packed.push({...x,n,replacement,originalSHA:await sha(x.raw),candidateSHA:await sha(changed[n]),packedSHA:await sha(replacement)})}packed.sort((a,b)=>b.start-a.start);
 let out=entry;for(const q of packed)out=out.slice(0,q.start)+q.replacement+out.slice(q.end);
 let back=out;for(const q of packed.slice().reverse()){ck(back.slice(q.start,q.start+q.replacement.length)===q.replacement,'exact entry packed inverse');back=back.slice(0,q.start)+q.packed+back.slice(q.start+q.replacement.length)}ck(back===entry,'exact full modern inverse');for(const q of packed)ck(await unzip(slot(out,q.n).packed)===changed[q.n],'exact new packed slot');ck(slot(out,'city2d-rebuild-links.js').packed===slot(entry,'city2d-rebuild-links.js').packed&&slot(out,'city2d-rebuild-ground.js').packed===slot(entry,'city2d-rebuild-ground.js').packed&&slot(out,'city2d-perspective.js').packed===slot(entry,'city2d-perspective.js').packed,'original physical geometry and eye unchanged');
 ck(await sha(out)===expectedWetMask.entry&&enc.encode(out).length===expectedWetMask.bytes,'exact final wet entry');
 return {entry:out,changed,proof:{sourceOnly:true,mayDeploy:false,officialAcceptance:false,signedGeometryChanged:false,routeAuthorityChanged:false,collisionChanged:false,originalEyeUnchanged:true,tag,originalEntry,candidateEntry:await sha(out),candidateBytes:enc.encode(out).length,compatibility,spans:Object.fromEntries(Object.entries(semantic).map(([n,q])=>[n,q.map(x=>({start:x.at,end:x.end,old:x.old,replacement:x.replacement}))])),assets:packed.map(({n,start,end,originalSHA,candidateSHA,packedSHA})=>({name:n,start,end,originalSHA,candidateSHA,packedSHA})),inverse:true}};
}
async function summary(m){const rows=[];for(const name of [...m.keys()].sort((a,b)=>a.localeCompare(b,'en'))){const s=m.get(name);rows.push({name,bytes:enc.encode(s).length,sha:await sha(s)})}const len=rows.reduce((n,q)=>n+q.bytes+enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n').length,0),a=new Uint8Array(len);let at=0;for(const q of rows){const h=enc.encode(JSON.stringify([q.name,q.bytes,'application/javascript+module'])+'\n'),b=enc.encode(m.get(q.name));a.set(h,at);at+=h.length;a.set(b,at);at+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(a),framed:len}}
export async function prepareR1263NativeBridgeWetMask({originalModules,priorOrdinaryPlanRaw}){ck(originalModules instanceof Map&&originalModules.size===72,'original module set');const a=await summary(originalModules);ck(a.roster==='db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158'&&a.frame==='0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8'&&a.framed===36913936,'actual immutable full frame');const q=await stageR1263NativeBridgeWetMask(originalModules.get('world63-map296-entry.mjs'),{priorOrdinaryPlanRaw}),m=new Map(originalModules);m.set('world63-map296-entry.mjs',q.entry);const b=await summary(m),changes=b.rows.filter((x,i)=>x.sha!==a.rows[i].sha);ck(changes.length===1&&changes[0].name==='world63-map296-entry.mjs'&&b.roster===expectedWetMask.roster&&b.frame===expectedWetMask.frame&&b.framed===expectedWetMask.framed,'71 unchanged actual modules and exact candidate');return{modules:m,stage:q,proof:{...q.proof,original:{roster:a.roster,frame:a.frame,framed:a.framed},candidate:{roster:b.roster,frame:b.frame,framed:b.framed,changed:changes},unchanged:71}}}
