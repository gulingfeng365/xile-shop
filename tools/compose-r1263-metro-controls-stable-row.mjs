// Exact R1263 only, reuse reviewed #2757 stable metro control row.
// Pure artifact preparation; no network, deployment or actual game execution.
export const exact=Object.freeze({
  "version": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "main": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "candidate": {
    "frame": "73a5a79f56e57f1c19fb9d792bf4f8b1480a4fada8fe02aed2ceabf1f1a04739",
    "roster": "ed265d62d28acfd8e4df7da80d7a427739a558c92568b76328b30926292b4f75",
    "framed": 36914200,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918220,
        "sha": "97bfa10ab5fec2efbf004d31c6417a27f3ee62b41e2ce29e47a7f829d587240f"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d.js",
      "before": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "after": "e4283a476f6c75e897aa456d9df00313d64be65b5e4821805b9ba71077a9d73f",
      "beforeBytes": 961683,
      "afterBytes": 961753,
      "gzip": "7bc625d0e2be297c35ef6b5f339b974f5e795bede07bb1dd324be2882be474b8"
    },
    {
      "name": "city2d-rebuild-game.js",
      "before": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "after": "b01c649c25c65eff7d23498810dfaba580da6b8cf7eba84505c7deb28c0a8557",
      "beforeBytes": 61802,
      "afterBytes": 62241,
      "gzip": "c416b4a331d17224e2017e3b549e1e37488d8ba2f74c0eeb85adafe273e35c3a"
    }
  ],
  "oldEntry": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
  "bindingCount": 91,
  "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
  "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
  "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
  "deployment": "ea276459-809b-482b-b8ab-b68c22863c9c",
  "etag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81"
});
const edits=[{"before":"    const run=id=>{\n      if(!view)return act(id);\n      if(!metroControlCurrent(view,id)||metroRendered?.owner!==owner||metroRendered.key!==key){\n        if(id==='alight')staleAlightNotice();return\n      }\n      if(id==='board'&&metroRendered.boardOffer!==(owner.fare()?.offer??null))return;\n      return act(id)\n    };","after":"    const run=id=>{\n      if(!owner)return act(id);\n      // Identical displayed controls may outlive a same-owner update.\n      // Re-read the latest rendered view; never reuse an old action key.\n      const live=metroRendered;\n      if(live?.owner!==owner||!metroControlCurrent(live,id)){\n        if(id==='alight')staleAlightNotice();return\n      }\n      if(id==='board'&&live.boardOffer!==(owner.fare()?.offer??null))return;\n      return act(id)\n    };"},{"before":"    const signature=JSON.stringify([key,p?.stage,p?.stationId,p?.toId,recommended,actions.map(a=>[a.id,a.label,!!a.disabled])]);","after":"    // Keep the visible row stable while its displayed semantic choices\n    // and owner are unchanged. The separately updated metroRendered key,\n    // offer and original pointerdown/click guard still revoke stale presses.\n    const signature=JSON.stringify([p?.stage,p?.lineId,p?.stationId,p?.toId,recommended,!!owner?.pending(),actions.map(a=>[a.id,a.label,!!a.disabled])]);"},{"before":"        if(metroControlCurrent(view)&&current?.stage==='platform'&&!session.metro().pending()){","after":"        const live=metroRendered;\n        if(live?.owner===owner&&metroControlCurrent(live)&&current?.stage==='platform'&&!session.metro().pending()){"}];
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join(''),check=(x,m)=>{if(!x)throw Error(m)};
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const compress=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
export async function stageR1263MetroStableEntry(entry){
 check(await sha(entry)===exact.oldEntry,'exact current entry');const packed=[...entry.matchAll(/"\/([a-zA-Z0-9_.-]+\.js)":"([A-Za-z0-9+/=]+)"/g)];check(packed.length===181&&new Set(packed.map(m=>m[1])).size===packed.length,'unique JS asset scope');
 const getSlot=n=>{const x=packed.find(m=>m[1]===n);check(x,'missing slot');const prefix=JSON.stringify('/'+n)+':"',start=x.index+prefix.length;return{n,start,end:start+x[2].length,encoded:x[2]}};
 const s=getSlot('city2d-rebuild-game.js'),c=getSlot('city2d.js');s.raw=await unpack(s.encoded);c.raw=await unpack(c.encoded);let next=s.raw;for(const e of edits){check(next.split(e.before).length===2,'unique semantic anchor');next=next.replace(e.before,e.after)}let inv=next;for(const e of [...edits].reverse())inv=inv.replace(e.after,e.before);check(inv===s.raw,'semantic inverse');s.next=next;
 const re=/('\.\/city2d-rebuild-game\.js\?v=)([^']+)(')/g;let edgeCount=0;
 c.next=c.raw.replace(re,(_,p,ver,end)=>{check(!ver.includes('metro-stable-controls-b01c649c25c6'),'duplicated tag');edgeCount++;return p+ver.replace(/(&retry=1)?$/,(_,suffix='')=>'-metro-stable-controls-b01c649c25c6'+suffix)+end});check(edgeCount===2&&c.next.replaceAll('-metro-stable-controls-b01c649c25c6','')===c.raw,'complete cache inverse');
 const refs=[];for(const slot of packed){const raw=slot[1]===s.n?s.raw:slot[1]===c.n?c.raw:await unpack(slot[2]);const count=(raw.match(/\.\/city2d-rebuild-game\.js\?v=/g)||[]).length;if(count)refs.push({name:slot[1],count})}check(refs.length===1&&refs[0].name===c.n&&refs[0].count===2,'complete JS import closure');
 const rows=[s,c];const actual=[];for(const x of rows){x.replacement=await compress(x.next);check(await unpack(x.replacement)===x.next,'gzip inverse');actual.push({name:x.n,before:await sha(x.raw),after:await sha(x.next),beforeBytes:enc.encode(x.raw).length,afterBytes:enc.encode(x.next).length,gzip:await sha(Uint8Array.from(atob(x.replacement),c=>c.charCodeAt(0)))})}check(JSON.stringify(actual.sort((a,b)=>a.name.localeCompare(b.name)))===JSON.stringify([...exact.leaves].sort((a,b)=>a.name.localeCompare(b.name))),'exact raw and compressed leaves');
 let result=entry;for(const x of rows.sort((a,b)=>b.start-a.start))result=result.slice(0,x.start)+x.replacement+result.slice(x.end);let restored=result;for(const x of [...rows].reverse())restored=restored.slice(0,x.start)+x.encoded+restored.slice(x.start+x.replacement.length);check(restored===entry&&await sha(result)===exact.candidate.changed[0].sha,'packed full inverse/current exact candidate');return{entry:result,city:c.next,game:s.next,proof:{leaves:actual,refs,sourceOnly:true,mayDeploy:false,packedInverse:true}};
}
export async function prepareR1263MetroStable({originalModules,observed}){
 check(originalModules instanceof Map&&originalModules.size===72,'actual 72 modules');check(observed?.versionId===exact.version&&observed?.deploymentId===exact.deployment&&observed?.mainModule===exact.main&&observed?.percentage===100&&observed?.bindingCount===exact.bindingCount&&observed?.bindingDigest===exact.bindingDigest&&observed?.runtimeDigest===exact.runtimeDigest&&observed?.settingsDigest===exact.settingsDigest&&observed?.scriptEtag===exact.etag&&observed?.keepOriginalAssets===true,'exact current metadata');
 const modules=new Map(originalModules),before=await summary(modules);check(before.roster===exact.original.roster&&before.frame===exact.original.frame&&before.framed===exact.original.framed,'actual full original bytes');
 const staged=await stageR1263MetroStableEntry(modules.get(exact.main));modules.set(exact.main,staged.entry);const after=await summary(modules),changed=after.rows.filter((x,i)=>x.sha!==before.rows[i].sha);check(after.roster===exact.candidate.roster&&after.frame===exact.candidate.frame&&after.framed===exact.candidate.framed&&JSON.stringify(changed)===JSON.stringify(exact.candidate.changed),'exact full result/71 unchanged');return{modules,proof:{...staged.proof,original:exact.original,candidate:exact.candidate,requiredMainModule:exact.main}};
}
