// Optional same-original public freight door navigation plus reviewed ordinary indoor source package.
import{prepareR1263OrdinaryIndoorFull}from'./compose-r1263-ordinary-indoor-full.mjs';
import{freightPublicDoorEdits}from'./stage-r1263-freight-public-door.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',city='city2d.js',wideNames=["city2d-formal-local-scene-overlay.js","city2d-rebuild-access.js","city2d-rebuild-exterior.js","city2d-rebuild-game.js","city2d-rebuild-population.js","city2d-rebuild-session.js","city2d-rebuild-walkers.js","city2d-rebuild-world.js","city2d-vehicles.js","city2d.js","city2d-ambient-motion.js","city2d-society.js","city2d-sealed-shop-threshold.js","city2d-retail-model-visitors.js","city2d-rebuild-interior3d.js","city2d-rebuild-floor.js","city2d-rebuild-activity.js"];
const slot=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k);ck(i>=0&&s.lastIndexOf(k)===i,'unique packed '+n);const start=i+k.length,end=s.indexOf('"',start);return {start,end,encoded:s.slice(start,end)}};
function parts(raw,edits,changed){const spans=edits.map((e,i)=>{const value=changed?e.after:e.before,start=raw.indexOf(value);ck(start>=0&&start===raw.lastIndexOf(value),'unique exact freight span '+i);return{id:i,start,end:start+value.length,value,replacement:e.after}}).sort((a,b)=>a.start-b.start),pieces=[];let at=0;for(const x of spans){ck(x.start>=at,'exact nonoverlap source');pieces.push(raw.slice(at,x.start));at=x.end}pieces.push(raw.slice(at));return{spans,pieces}}
const join=(pieces,values)=>pieces.map((x,i)=>x+(values[i]??'')).join('');
function replaceCity(owner,encoded){const q=slot(owner,city),next=owner.slice(0,q.start)+encoded+owner.slice(q.end);ck(next.slice(0,q.start)+q.encoded+next.slice(q.start+encoded.length)===owner,'exact packed owner inverse');return next}
function replaceSlots(owner,values){const edits=Object.entries(values).map(([n,replacement])=>({...slot(owner,n),replacement})).sort((a,b)=>b.start-a.start);let out=owner;for(const x of edits)out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inv=out;for(const x of edits.slice().reverse()){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact reverse packed span');inv=inv.slice(0,x.start)+x.encoded+inv.slice(x.start+x.replacement.length)}ck(inv===owner,'complete packed inverse');return out}
async function combineFreightCity(originalEntry,wideEntry,edits){
 ck(await sha(originalEntry)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d'&&await sha(wideEntry)==='b04312a6eed53a3414b8de8a559aae770f747eb0ed6324a0e70fb80719314e87','exact original/ordinary-indoor owner');
 const oSlot=slot(originalEntry,city),wSlot=slot(wideEntry,city),o=await unpack(oSlot.encoded),w=await unpack(wSlot.encoded);ck(await sha(o)==='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72'&&await sha(w)==='bdcff5ae30e60b91a768ef383468e55887c17f7c9b6d966c1e878a77c177a1cc','actual exact city parents');
 const a=parts(o,edits,false),b=parts(w,edits,false),ids=q=>q.spans.map(x=>x.id).join();ck(a.spans.length===4&&ids(a)===ids(b)&&a.spans.every((x,i)=>x.value===b.spans[i].value),'four original freight anchors untouched by ordinary indoor');
 const freight=join(a.pieces,a.spans.map(x=>x.replacement));ck(await sha(freight)==='6ea0170c36cea0665c862b50d56ea4772f9018a21a233cc66c282a3bd3d5b1ce','reviewed #2826 exact standalone city');
 const q=parts(freight,edits,true);ck(ids(q)===ids(a)&&q.pieces.every((x,i)=>x===a.pieces[i]),'standalone freight only four spans');
 const forward=join(b.pieces,b.spans.map(x=>x.replacement)),reverse=join(q.pieces.map((x,i)=>{ck(x===a.pieces[i],'exact unchanged freight gaps');return b.pieces[i]}),q.spans.map(x=>x.value));ck(reverse===forward,'both independent logical orders exact');
 const combined=parts(forward,edits,true);ck(await sha(forward)==='d69e6f1370a3aaf965b4565f28b9e2b36a35801d7ab883e221fb5aa1f3661eca'&&b.pieces.every((x,i)=>x===combined.pieces[i]),'exact ordinary source gaps preserved');
 ck(join(combined.pieces,b.spans.map(x=>x.value))===w&&join(a.pieces,combined.spans.map(x=>x.value))===freight,'complete logical inverse to both city parents');
 const freightEncoded=await pack(freight),candidateEncoded=await pack(forward),freightEntry=replaceCity(originalEntry,freightEncoded),entry=replaceCity(wideEntry,candidateEncoded);ck(await unpack(freightEncoded)===freight&&await unpack(candidateEncoded)===forward,'packed actual leaf roundtrip');
 // Reverse packed order applies exactly the already-approved wide-parent
 // outside-city bytes while retaining the freight semantic result.
 const wideReplacements=Object.fromEntries(wideNames.map(n=>[n,slot(wideEntry,n).encoded]));ck(replaceSlots(originalEntry,wideReplacements)===wideEntry,'actual wide parent only reviewed packed slots');const reversePacked={...wideReplacements,[city]:candidateEncoded};ck(replaceSlots(freightEntry,reversePacked)===entry&&replaceCity(entry,wSlot.encoded)===wideEntry&&replaceCity(freightEntry,oSlot.encoded)===originalEntry,'both exact packed parent compositions and both full inverses');
 const spans=[];for(let i=0;i<a.spans.length;i++)spans.push({id:a.spans[i].id,originalStart:a.spans[i].start,originalEnd:a.spans[i].end,ordinaryIndoorStart:b.spans[i].start,ordinaryIndoorEnd:b.spans[i].end,original:await sha(a.spans[i].value),ordinaryIndoor:await sha(b.spans[i].value),freight:await sha(q.spans[i].value),combined:await sha(combined.spans[i].value)});
 return{entry,freightEntry,city:forward,proof:{originalCity:await sha(o),ordinaryIndoorCity:await sha(w),freightCity:await sha(freight),combinedCity:await sha(forward),originalEncoded:await sha(oSlot.encoded),ordinaryIndoorEncoded:await sha(wSlot.encoded),freightEncoded:await sha(freightEncoded),combinedEncoded:await sha(candidateEncoded),originalStart:oSlot.start,originalEnd:oSlot.end,ordinaryIndoorStart:wSlot.start,ordinaryIndoorEnd:wSlot.end,spans,bothOrdersSame:true,exactInverse:true}};
}
async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const expectedR1263OrdinaryIndoorFreight={
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "mayAuthorizePickup": false,
  "metadata": {
    "versionId": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
    "deploymentId": "ea276459-809b-482b-b8ab-b68c22863c9c",
    "mainModule": "world63-map296-entry.mjs",
    "percentage": 100,
    "bindingCount": 91,
    "bindingDigest": "27aaab1168fe166bf6ba8d0a821540a4cfc5d4720dbb4a70fb618685cfe12fd9",
    "settingsDigest": "0c30de5b74705d1029a1e755173e7b1a015cb8eeb07955ceae127d13d4e7497b",
    "runtimeDigest": "bb52ec22e802d2ff250fa11e51092091baa6a33199dfe5d83023165830d0bc86",
    "scriptEtag": "aed4c2e7be798acf8729417d51cd2768a044661fec8ee315bc096379d0042d81",
    "keepOriginalAssets": true
  },
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "ordinaryIndoor": {
    "roster": "b99b4dfd316e5ffc6d4f6dfa8c802fcae84311f1df734994fe438456a0917347",
    "frame": "613fab0517414fe48508bc3d52107d195938a1eb290d6d9372ec843fc4e518b3",
    "framed": 36928630,
    "changed": [
      {
        "name": "pop-formal-workforce-capacity-runtime.mjs",
        "bytes": 33712,
        "sha": "fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16"
      },
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2930976,
        "sha": "b04312a6eed53a3414b8de8a559aae770f747eb0ed6324a0e70fb80719314e87"
      },
      {
        "name": "world63-statistics-runtime.mjs",
        "bytes": 553416,
        "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
      }
    ]
  },
  "freightParentEvidenceOnly": {
    "roster": "f15b6486bc28898861f127f2dd8f3bbb8722619126f020efa360c82bbdee6b67",
    "frame": "47651fda1eb85be991ffd783c142af64fd17d61bdfc4fac5f96cf5b338f5b3df",
    "framed": 36914856,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918876,
        "sha": "65580a3382c669a0621d6149efd9c30db0f6a7f0bf173aa6515a5cf7882842af"
      }
    ]
  },
  "candidate": {
    "roster": "921f3b3f121824a1dc5c818d4a89a63e5da045bff10b560df8582fc17bcbf8b2",
    "frame": "09cea53259102218a3e2984231accf78179ee0c1b4ee16c337d90a841cad33fc",
    "framed": 36929534,
    "changed": [
      {
        "name": "pop-formal-workforce-capacity-runtime.mjs",
        "bytes": 33712,
        "sha": "fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16"
      },
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2931880,
        "sha": "80266da99c66eff2544e65ccb5120c02242341f8766fe34f76867ecac3f6922f"
      },
      {
        "name": "world63-statistics-runtime.mjs",
        "bytes": 553416,
        "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
      }
    ]
  },
  "cityProof": {
    "originalCity": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
    "ordinaryIndoorCity": "bdcff5ae30e60b91a768ef383468e55887c17f7c9b6d966c1e878a77c177a1cc",
    "freightCity": "6ea0170c36cea0665c862b50d56ea4772f9018a21a233cc66c282a3bd3d5b1ce",
    "combinedCity": "d69e6f1370a3aaf965b4565f28b9e2b36a35801d7ab883e221fb5aa1f3661eca",
    "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
    "ordinaryIndoorEncoded": "096ce61dd876fa81cffc983b48b891a850b0d86c9f0d1313a620bc53bebbff39",
    "freightEncoded": "5fc9a2f08fa241e1c96c297651fda2c86c12b726ad523314c842d6c71eb29ad9",
    "combinedEncoded": "399b63f7b20d43510632d767d25637e488f3ee5b4e38d933826c56ff8585f770",
    "originalStart": 1967550,
    "originalEnd": 2382394,
    "ordinaryIndoorStart": 1974290,
    "ordinaryIndoorEnd": 2390278,
    "spans": [
      {
        "id": 0,
        "originalStart": 561565,
        "originalEnd": 561668,
        "ordinaryIndoorStart": 563092,
        "ordinaryIndoorEnd": 563195,
        "original": "8cb7d7b00b2d22399334f0aec1d262261f8651b2557260e9a7317f7fb256e7ba",
        "ordinaryIndoor": "8cb7d7b00b2d22399334f0aec1d262261f8651b2557260e9a7317f7fb256e7ba",
        "freight": "60166f3d02edc2192118ecc33d6f9fb9f65c18628b830832881806b4fba8a9d0",
        "combined": "60166f3d02edc2192118ecc33d6f9fb9f65c18628b830832881806b4fba8a9d0"
      },
      {
        "id": 1,
        "originalStart": 760685,
        "originalEnd": 760770,
        "ordinaryIndoorStart": 762469,
        "ordinaryIndoorEnd": 762554,
        "original": "da6715e07259e7d2752ab8c6095b895c2592bc748bfa2b9e3c8a6e4edfcc6ccb",
        "ordinaryIndoor": "da6715e07259e7d2752ab8c6095b895c2592bc748bfa2b9e3c8a6e4edfcc6ccb",
        "freight": "97b8c448a7d8d83b4a490dc4d3feb51d47cb952dc72faf0215495ae746616822",
        "combined": "97b8c448a7d8d83b4a490dc4d3feb51d47cb952dc72faf0215495ae746616822"
      },
      {
        "id": 2,
        "originalStart": 760987,
        "originalEnd": 761191,
        "ordinaryIndoorStart": 762771,
        "ordinaryIndoorEnd": 762975,
        "original": "fd98e335a0e9740cc9d3fb9eb6b5f09adda8a490c325c563c0a570ac3bdb7e58",
        "ordinaryIndoor": "fd98e335a0e9740cc9d3fb9eb6b5f09adda8a490c325c563c0a570ac3bdb7e58",
        "freight": "5690b73b421fd82814451b7f90590dd23805be1b1002dd2239086272f4dd1e1f",
        "combined": "5690b73b421fd82814451b7f90590dd23805be1b1002dd2239086272f4dd1e1f"
      },
      {
        "id": 3,
        "originalStart": 820764,
        "originalEnd": 820846,
        "ordinaryIndoorStart": 822854,
        "ordinaryIndoorEnd": 822936,
        "original": "7d9212122767989497c8a8bc5b393881f222df9b01f07985706498685621d467",
        "ordinaryIndoor": "7d9212122767989497c8a8bc5b393881f222df9b01f07985706498685621d467",
        "freight": "2054d21a7d537bc564b09385b0b86718eb71cb80c5d5b2037779f6c269edaccd",
        "combined": "2054d21a7d537bc564b09385b0b86718eb71cb80c5d5b2037779f6c269edaccd"
      }
    ],
    "bothOrdersSame": true,
    "exactInverse": true
  },
  "unchangedOtherModules": 68
};
async function prepareR1263OrdinaryIndoorFreightFull({originalModules,observed,planRaw}){
 const wide=await prepareR1263OrdinaryIndoorFull({originalModules,observed,planRaw}),q=await combineFreightCity(originalModules.get(main),wide.modules.get(main),freightPublicDoorEdits),modules=new Map(wide.modules);modules.set(main,q.entry);
 const freight=new Map(originalModules);freight.set(main,q.freightEntry);
 const b=await summary(originalModules),summ=async m=>{const x=await summary(m);return{roster:x.roster,frame:x.frame,framed:x.framed,changed:x.rows.filter((r,i)=>r.sha!==b.rows[i].sha)}};
 const original={roster:b.roster,frame:b.frame,framed:b.framed},wideProof=await summ(wide.modules),freightEvidence=await summ(freight),candidate=await summ(modules),unchangedOtherModules=[...modules].filter(([n,raw])=>raw===originalModules.get(n)).length;
 ck(unchangedOtherModules===68&&candidate.changed.length===4&&freightEvidence.changed.length===1&&freightEvidence.changed[0].name===main&&[...modules].every(([n,raw])=>n===main||raw===wide.modules.get(n)),'only exact modern city slot delta vs reviewed ordinary indoor parent; other approved owners fixed');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,mayAuthorizePickup:false,metadata:observed,original,ordinaryIndoor:wideProof,freightParentEvidenceOnly:freightEvidence,candidate,cityProof:q.proof,unchangedOtherModules};ck(JSON.stringify(proof)===JSON.stringify(expectedR1263OrdinaryIndoorFreight),'exact independently reproduced complete final artifact');return{modules,proof};
}

export{prepareR1263OrdinaryIndoorFreightFull,combineFreightCity,expectedR1263OrdinaryIndoorFreight};