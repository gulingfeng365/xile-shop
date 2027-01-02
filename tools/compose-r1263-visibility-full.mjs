// Exact R1263 source-only foreground settlement guard, no game, deploy or writes.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};

const pins=Object.freeze({main:'world63-map296-entry.mjs',version:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',deployment:'ea276459-809b-482b-b8ab-b68c22863c9c',entry:'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',city:'02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72',society:'e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e',candidateSociety:'e81ed9910fc925cd164c084b2072f0589206dcb67fef4491be876987225153ba',originalFrame:'0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8',originalRoster:'db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158',bindingCount:91,bindingDigest:'27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9',settingsDigest:'0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b',runtimeDigest:'bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86',etag:'aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81'});
const before=" document.addEventListener('visibilitychange',()=>{\n  if(!document.hidden&&!data?.me.incident&&(data?.me.work||data?.me.assignment)&&!data.paused)sync({type:'pulse'})\n });",after=" document.addEventListener('visibilitychange',()=>{\n  // Foreground recovery is not itself a settlement command. Reuse the\n  // existing heartbeat policy for an actual career/assignment, never a\n  // completed or exhausted retained work record. Other wake reads remain.\n  if((data?.me.work||data?.me.assignment)&&automaticSocietyRefresh(data,{\n   officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,syncAfterError\n  })==='pulse')sync({type:'pulse'})\n });";
const 
  oldEdge="'./city2d-society.js?v=case-clock-1180-retail-1c997a6c3baa-recruitment-stride-market-v1-wage-reference-cd018590464e-compare-stable-67df89e57271-r1260-narrow-ui-73e470eceedc78da'",
  newEdge=oldEdge.slice(0,-1)+"-visibility-guard-e81ed9910fc9'";
export const expectedVisibilityFull=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "requiredMainModule": "world63-map296-entry.mjs",
  "original": {
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "framed": 36913936
  },
  "candidate": {
    "frame": "d07f27690c0a6943d8fd47cbcfcf38ab032d20054fc1f8205bbf78e5c2c3c03a",
    "roster": "b85ce40cbe3e16fb5d0b51f894bf58366d6206111484dc8daaa37f272b2ebce5",
    "framed": 36914332,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918352,
        "sha": "2c2e66ba5e78bd8749390dc7eb237bea4a29a99f8c73ea0cf2e75c7ac15eaa67"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d-society.js",
      "old": "e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e",
      "new": "e81ed9910fc925cd164c084b2072f0589206dcb67fef4491be876987225153ba",
      "bytes": 409946
    },
    {
      "name": "city2d.js",
      "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "new": "49835fc879408245826365f91d489489f95959a7a517ab8c03e7d4aa0e36782e",
      "bytes": 961713
    }
  ],
  "refs": [
    {
      "name": "city2d.js",
      "count": 1
    }
  ],
  "packedInverse": true
});
export async function prepareR1263VisibilityFull({originalModules,observed}){
 ck(originalModules instanceof Map&&originalModules.size===72&&observed?.versionId===pins.version&&observed?.deploymentId===pins.deployment&&observed?.mainModule===pins.main&&observed?.percentage===100&&observed?.bindingCount===pins.bindingCount&&observed?.bindingDigest===pins.bindingDigest&&observed?.settingsDigest===pins.settingsDigest&&observed?.runtimeDigest===pins.runtimeDigest&&observed?.scriptEtag===pins.etag&&observed?.keepOriginalAssets===true,'exact metadata');
 const o=await summary(originalModules);ck(o.roster===pins.originalRoster&&o.frame===pins.originalFrame&&o.framed===36913936,'actual immutable baseline');const orig=originalModules.get(pins.main);ck(await sha(orig)===pins.entry,'actual modern entry');
 const a=getSlot(orig,'city2d-society.js'),b=getSlot(orig,'city2d.js'),ar=await unpack(a.encoded),br=await unpack(b.encoded);
 ck(await sha(ar)===pins.society&&await sha(br)===pins.city,'actual two leaves');
 ck(ar.split(before).length===2&&br.split(oldEdge).length===2,'unique original spans');const s=ar.replace(before,()=>after),c=br.replace(oldEdge,newEdge);ck(s.replace(after,()=>before)===ar&&c.replace(newEdge,oldEdge)===br&&await sha(s)===pins.candidateSociety,'source exact inverse and candidate');
 const refs=[],js=[...orig.matchAll(/"\/([a-zA-Z0-9_.-]+\.js)":"([A-Za-z0-9+/=]+)"/g)];ck(js.length===181&&new Set(js.map(x=>x[1])).size===181,'original complete JS assets');for(const x of js){const raw=x[1]===a.n?ar:x[1]===b.n?br:await unpack(x[2]);const count=(raw.match(/\.\/city2d-society\.js\?v=/g)||[]).length;if(count)refs.push({name:x[1],count})}ck(JSON.stringify(refs)===JSON.stringify([{name:b.n,count:1}]),'sole cache edge');
 const edits=[{...a,next:s},{...b,next:c}].sort((a,b)=>b.start-a.start);for(const x of edits){x.replacement=await pack(x.next);ck(await unpack(x.replacement)===x.next,'gzip inverse')}let entry=orig;for(const x of edits)entry=entry.slice(0,x.start)+x.replacement+entry.slice(x.end);let inv=entry;for(const x of [...edits].reverse())inv=inv.slice(0,x.start)+x.encoded+inv.slice(x.start+x.replacement.length);ck(inv===orig,'complete packed inverse');
 const modules=new Map(originalModules);modules.set(pins.main,entry);const p=await summary(modules),changed=p.rows.filter((x,i)=>x.sha!==o.rows[i].sha);ck(changed.length===1&&changed[0].name===pins.main,'71 original modules unchanged');const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,requiredMainModule:pins.main,original:{frame:o.frame,roster:o.roster,framed:o.framed},candidate:{frame:p.frame,roster:p.roster,framed:p.framed,changed},leaves:[{name:a.n,old:await sha(ar),new:await sha(s),bytes:enc.encode(s).length},{name:b.n,old:await sha(br),new:await sha(c),bytes:enc.encode(c).length}],refs,packedInverse:true};ck(JSON.stringify(proof)===JSON.stringify(expectedVisibilityFull),'exact pinned full result');return{modules,proof};
}