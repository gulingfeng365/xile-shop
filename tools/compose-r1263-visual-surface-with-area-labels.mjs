// Exact same-R1263 ordinary visual + public area-label composition; no game/runtime or production write.
import{prepareR1263CivilianVisualSurfaceFull}from'./compose-r1263-civilian-visual-surface-full.mjs';
import{prepareR1263AreaLabels,accessEdits,cityEdits}from'./compose-r1263-measured-area-labels.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',access='city2d-rebuild-access.js',game='city2d-rebuild-game.js',city='city2d.js',tag='r1263-area-labels-a6c3bceb5499';
const areaNames=[access,game,city],surfaceNames=['city2d-rebuild-walkers.js',game,city,'city2d-society.js','city2d-ambient-motion.js','city2d-rebuild-population.js',access,'city2d-rebuild-exterior.js','city2d-rebuild-world.js','city2d-rebuild-session.js','city2d-vehicles.js'];
const slot=(s,n)=>{const key=JSON.stringify('/'+n)+':"',i=s.indexOf(key);ck(i>=0&&s.lastIndexOf(key)===i,'unique packed asset '+n);const start=i+key.length,end=s.indexOf('"',start);return{name:n,start,end,encoded:s.slice(start,end)}};
async function replaceSlots(owner,replacements){
 const edits=Object.entries(replacements).map(([n,replacement])=>({...slot(owner,n),replacement})).sort((a,b)=>b.start-a.start);let out=owner;
 for(const x of edits)out=out.slice(0,x.start)+x.replacement+out.slice(x.end);
 let inv=out;for(const x of edits.slice().reverse()){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact backwards packed span');inv=inv.slice(0,x.start)+x.encoded+inv.slice(x.start+x.replacement.length)}
 ck(inv===owner,'entire packed owner inverse');return out;
}
const stamp=s=>{ck(!s.includes(tag),'no duplicate area tag');return s.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r)};
const strip=s=>{ck(s.includes('-'+tag)&&s.split('-'+tag).length===2,'one exact area tag');return s.replace('-'+tag,'')};
function collect(s,semantic,target,count,isArea=false){
 const spans=[];for(const [i,p]of semantic.entries()){const value=isArea?p.replacement:p.old,start=s.indexOf(value);ck(start>=0&&start===s.lastIndexOf(value),'unique public area semantic anchor '+i);spans.push({id:'semantic-'+i,start,end:start+value.length,value,kind:'semantic',replacement:p.replacement})}
 if(target){const key="'./"+target+"?v=";let at=0,i=0;while((at=s.indexOf(key,at))>=0){const start=at+key.length,end=s.indexOf("'",start),value=s.slice(start,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(value),'exact cache syntax');spans.push({id:'cache-'+i++,start,end,value,kind:'cache'});at=end+1}ck(i===count,'actual cache edge count')}
 spans.sort((a,b)=>a.start-b.start);const pieces=[];let pos=0;for(const x of spans){ck(x.start>=pos,'disjoint semantic/cache source coordinates');pieces.push(s.slice(pos,x.start));pos=x.end}pieces.push(s.slice(pos));return{pieces,spans};
}
const join=(pieces,values)=>pieces.map((s,i)=>s+(values[i]??'')).join('');
async function combineShared(old,surface,area,name,semantic,target,count){
 const o=collect(old,semantic,target,count),v=collect(surface,semantic,target,count),a=collect(area,semantic,target,count,true);
 ck(o.spans.map(x=>x.id).join()===v.spans.map(x=>x.id).join()&&o.spans.map(x=>x.id).join()===a.spans.map(x=>x.id).join(),'same original logical order');
 ck(o.pieces.every((x,i)=>x===a.pieces[i]),'area parent only exact declared spans');
 const values=[];for(let i=0;i<o.spans.length;i++){const x=o.spans[i],y=v.spans[i],z=a.spans[i];if(x.kind==='semantic'){ck(x.value===y.value&&z.value===x.replacement,'public semantic old anchor untouched by visual surface');values.push(z.value)}else{ck(z.value===stamp(x.value)&&x.value.endsWith('&retry=1')===y.value.endsWith('&retry=1'),'exact shared cache and retry scope');values.push(stamp(y.value))}}
 // Forward: actual checked surface span replacements only.
 let forward=surface;const edits=v.spans.map((x,i)=>({...x,replacement:values[i]}));for(const e of edits.slice().reverse())forward=forward.slice(0,e.start)+e.replacement+forward.slice(e.end);
 let inverse=forward;for(const e of edits){ck(inverse.slice(e.start,e.start+e.replacement.length)===e.replacement,'actual surface source inverse');inverse=inverse.slice(0,e.start)+e.value+inverse.slice(e.start+e.replacement.length)}ck(inverse===surface,'entire surface source inverse');
 // Reverse order: preserve actual area's already-present semantic changes;
 // restore the untouched surface gaps and normalize both cache tags.
 const reverseValues=a.spans.map((z,i)=>{const x=o.spans[i],y=v.spans[i];if(z.kind==='semantic'){ck(z.value===x.replacement&&y.value===x.value,'existing area semantic remains');return z.value}ck(strip(z.value)===x.value,'existing area exact original cache');return stamp(y.value)});
 const reverse=join(a.pieces.map((x,i)=>{ck(x===o.pieces[i],'original gap exact');return v.pieces[i]}),reverseValues);
 ck(reverse===forward,'both complete logical orders converge');
 const combined=collect(forward,semantic,target,count,true);
 ck(v.pieces.every((x,i)=>x===combined.pieces[i])&&combined.spans.every((x,i)=>x.value===values[i]),'no changes outside exact public areas and cache edges');
 ck(join(o.pieces,combined.spans.map((x,i)=>x.kind==='semantic'?x.value:(ck(strip(x.value)===v.spans[i].value,'combined cache inverse checked'),stamp(o.spans[i].value))))===area&&join(v.pieces,combined.spans.map((x,i)=>x.kind==='semantic'?v.spans[i].value:strip(x.value)))===surface,'exact combined source inverse to both parents');
 const proof=[];for(let i=0;i<o.spans.length;i++)proof.push({owner:name,id:o.spans[i].id,kind:o.spans[i].kind,originalStart:o.spans[i].start,originalEnd:o.spans[i].end,original:await sha(o.spans[i].value),surface:await sha(v.spans[i].value),area:await sha(a.spans[i].value),combined:await sha(values[i]),bothOrders:true});
 return{raw:forward,proof};
}
async function combineAreaEntry(original,surface,area,accessEdits,cityEdits){
 for(const [p,names]of [[surface,surfaceNames],[area,areaNames]])ck(await replaceSlots(original,Object.fromEntries(names.map(n=>[n,slot(p,n).encoded])))===p,'parent only declared original packed slots');
 const final=Object.fromEntries(surfaceNames.map(n=>[n,slot(surface,n).encoded])),spanProof=[];
 for(const name of areaNames){const [a,b,c]=await Promise.all([original,surface,area].map(s=>unpack(slot(s,name).encoded)));const q=await combineShared(a,b,c,name,name===access?accessEdits:name===city?cityEdits:[],name===game?access:name===city?game:null,name===game?1:name===city?2:0);final[name]=await pack(q.raw);ck(await unpack(final[name])===q.raw,'packed shared leaf readback');spanProof.push(...q.proof)}
 const entry=await replaceSlots(original,final);
 for(const p of [surface,area])ck(await replaceSlots(p,Object.fromEntries(surfaceNames.filter(n=>slot(p,n).encoded!==final[n]).map(n=>[n,final[n]])))===entry,'both independent packed parent orders exact');
 const leaves=[];for(const n of surfaceNames){const q=slot(original,n);leaves.push({name:n,start:q.start,end:q.end,originalEncoded:await sha(q.encoded),candidateEncoded:await sha(final[n]),originalRaw:await sha(await unpack(q.encoded)),candidateRaw:await sha(await unpack(final[n]))})}
 for(const n of ['city2d-steering.js','city2d-rebuild-vehicle-resume.js'])ck(slot(entry,n).encoded===slot(original,n).encoded,'no private-car B');
 return{entry,leaves,spanProof,bothOrdersSame:true,exactPackedInverse:true};
}
async function summary(mods){const inputs=[...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')),rows=[];for(const [name,raw]of inputs){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(inputs[i][1]);frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}

const expectedVisualSurfaceWithAreaLabels={
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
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
  "surface": {
    "roster": "b03f72598ed6dab5967cdc33ea961c50d318fdead621fbbb0ba03bc7172a078d",
    "frame": "c42ae0b6e8880a7d222cf16d618039628e8cc418be0bbdd45dbd9a5dbd93799f",
    "framed": 36924464,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2928028,
        "sha": "ed3cbf09e6965aba0847ef16944c10bc65c2b5577f2ef856c57416fb67e6772e"
      }
    ]
  },
  "area": {
    "roster": "7a47d1c3148e075b9a4c929459e1aeb36f45df38af42c536c9030ab2d8193155",
    "frame": "084f9f2dda9abb72f037d8cf9203029051dc95a21d37f4d017c86b3db0828555",
    "framed": 36914792,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918812,
        "sha": "f4a272ff05a73e306895464d4e6af4c9cda1051d58c5fec3223cbee230a752aa"
      }
    ]
  },
  "candidate": {
    "roster": "0ff9b6103ad60b8a0c6696bf7b9ecb3004a36973a6ca1717492445aed3be06b7",
    "frame": "f25a77fb8701b448a3332831d6a0d0e6904f781949bc600b7d07bba7d9c27662",
    "framed": 36925328,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2928892,
        "sha": "121eb57d01944aa0b2199f5b4efa56d2fc91273c34594f8a65303b6a86c0271a"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d-rebuild-walkers.js",
      "start": 1408205,
      "end": 1417121,
      "originalEncoded": "e637de27bacb212828d4f379ba7297c6e519365350c632555a76bc83bf340e19",
      "candidateEncoded": "4aa84c838d1e8bf49665d0152a873ac110cc25526d9bd8db7af63b683035d82c",
      "originalRaw": "f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56",
      "candidateRaw": "528010ff9753756ef6c28ef05e2808c5c0ffcddc6c9a3e344d98263ea61caedd"
    },
    {
      "name": "city2d-rebuild-game.js",
      "start": 1017363,
      "end": 1044175,
      "originalEncoded": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
      "candidateEncoded": "539649e201e60caa641ae912905e92ca69e008210f90924b9d36b6de5214ee87",
      "originalRaw": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidateRaw": "0da0bd1d6811e5b31a479e42324b8f089cc2ce77b3bdaca9d6819d5ae74ac948"
    },
    {
      "name": "city2d.js",
      "start": 1967550,
      "end": 2382394,
      "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
      "candidateEncoded": "dc06dd6b16af97af6cbbe3b2d324ac446cc1a498a492771f88d73851e1070bad",
      "originalRaw": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidateRaw": "5279c75df0c1b77805e3ef949dc879a22f79ccb8662086da0770b3f0a0df0f11"
    },
    {
      "name": "city2d-society.js",
      "start": 2562845,
      "end": 2737153,
      "originalEncoded": "626702331c472c5e5899d3012a9e5075201d11d2df0aa7151a3b8cee006cd603",
      "candidateEncoded": "0a1e32072922b0bcf524a0cdb0077fc4d6e8396a20c71ad4878d0d44e9bfcad8",
      "originalRaw": "e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e",
      "candidateRaw": "593e2bd88a9b013e5105e959d0775d2e0950036ee50884f9e1d7896368dded47"
    },
    {
      "name": "city2d-ambient-motion.js",
      "start": 2382425,
      "end": 2417149,
      "originalEncoded": "ae839d8f43783cde6a7054bc828c2790cca50742f603764891f6182dd835029a",
      "candidateEncoded": "0da2d4768305769889db1cb8b64dedc84bc43d784bb1e2fbbe399d30572f170b",
      "originalRaw": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
      "candidateRaw": "ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd"
    },
    {
      "name": "city2d-rebuild-population.js",
      "start": 1302133,
      "end": 1312645,
      "originalEncoded": "da3b19555d8a935eacb038acb9d4afa680c12be1c932756fa33b4a755bb373ab",
      "candidateEncoded": "9085466b85bd2c64f82fd4cd5ea2b4d8116c6472ac92797e656ad0f33210e692",
      "originalRaw": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
      "candidateRaw": "58fa331f54c06bbe79e8c91990cc4d6345603b61a5744fa2cb09979872772042"
    },
    {
      "name": "city2d-rebuild-access.js",
      "start": 733693,
      "end": 744541,
      "originalEncoded": "4f6f585222c196c15c99e254ab12ee265f4fef9631e79d911d1c9e35ae7d6e51",
      "candidateEncoded": "32feb259b3d84d65ad321a15fc57257e000e8446a6f36b5f25bcfd7b63f0e7a9",
      "originalRaw": "4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5",
      "candidateRaw": "7c534d2f0e02e1ab32a1821c891185fb7f8e765d7d7eae63ad5f87ec3d631c65"
    },
    {
      "name": "city2d-rebuild-exterior.js",
      "start": 997390,
      "end": 1009118,
      "originalEncoded": "173d200500af6f11cd4fd5163ba811e9486b13b5e3e28c77dd1abc5a6586022b",
      "candidateEncoded": "24d6e335a05e482d9ca3b434f2895f93840a677322cdad2bcaaeda8127bc928c",
      "originalRaw": "968b2056316d8ed76b7e41698e43a25bb6f250698e56f336db942bb1c453a071",
      "candidateRaw": "fb55585dc25afc02580075bfe2d51fcc953aa6d81d8d2ce6fa0b901a4d059946"
    },
    {
      "name": "city2d-rebuild-world.js",
      "start": 1426381,
      "end": 1435533,
      "originalEncoded": "40e85db43fd247506ca13cced3eda719ba9532162e6960ce1de670ac4608f36f",
      "candidateEncoded": "82cc8126d5018155b1161208f37c5ccc7ba9a1ad68509976b30a7f1054c8b118",
      "originalRaw": "a1418bcc44ccd575f85cdc9bdcec63d2e456a771991d62b18727c9c16f701e45",
      "candidateRaw": "d1079aed326abf08cdff9679f96c2fca7f08735b543ab46a47440bc3d954d743"
    },
    {
      "name": "city2d-rebuild-session.js",
      "start": 1325109,
      "end": 1384701,
      "originalEncoded": "3999b59d6702b2e2cd2d01ec10cdf905acd189355e49a68164ca43323da71fc0",
      "candidateEncoded": "7ddfe2b06fa0c12ff8325605f93cf01a775f0c2c059141d5c0d1e0e742ed3c70",
      "originalRaw": "bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b",
      "candidateRaw": "708d95c8bcd1270e6a6222d9e45897d2336c55d62c3cdc297ba54005af42a7b3"
    },
    {
      "name": "city2d-vehicles.js",
      "start": 1946351,
      "end": 1963219,
      "originalEncoded": "2802dc89759487818de235b0b35a47f0afb78f6c2e21e311258fc4d885a4d559",
      "candidateEncoded": "f54d5fe7eb55ac6fbc7e74d8086eb5bf4b9d9d3b4e38f540d3e56ef2709f06af",
      "originalRaw": "4b4ea26b8a2093bd2cddd7c424488cdd6379b962e867dda0fbc943f1f5daa1ce",
      "candidateRaw": "9b5952470a5ede566bd0207e3e8e0cd8bc0ec6359a5a4eae3c5f7b39c09016d1"
    }
  ],
  "spanProof": [
    {
      "owner": "city2d-rebuild-access.js",
      "id": "semantic-0",
      "kind": "semantic",
      "originalStart": 2444,
      "originalEnd": 2525,
      "original": "26229a76fdc235207d4b5830201b41e6720b9d8c8cfa01738afde528690aa395",
      "surface": "26229a76fdc235207d4b5830201b41e6720b9d8c8cfa01738afde528690aa395",
      "area": "86bd9caaccbba1e2c7a08eb5e677c76745e00d07b9d55e1efee3e940fec32b45",
      "combined": "86bd9caaccbba1e2c7a08eb5e677c76745e00d07b9d55e1efee3e940fec32b45",
      "bothOrders": true
    },
    {
      "owner": "city2d-rebuild-access.js",
      "id": "semantic-1",
      "kind": "semantic",
      "originalStart": 2664,
      "originalEnd": 3086,
      "original": "98447aa2e04bd29b388283a4410e201168c49230dfa56a945486435d372ef040",
      "surface": "98447aa2e04bd29b388283a4410e201168c49230dfa56a945486435d372ef040",
      "area": "f921ee28d388321ed545dacbc8292adab9ce9b3a2ed33b22e502e1cd903fff83",
      "combined": "f921ee28d388321ed545dacbc8292adab9ce9b3a2ed33b22e502e1cd903fff83",
      "bothOrders": true
    },
    {
      "owner": "city2d-rebuild-access.js",
      "id": "semantic-2",
      "kind": "semantic",
      "originalStart": 3264,
      "originalEnd": 3291,
      "original": "9e1788c07e7163ae90ac4b76db7c13c8674e1b9e37b08fc2602b4c833074f3cf",
      "surface": "9e1788c07e7163ae90ac4b76db7c13c8674e1b9e37b08fc2602b4c833074f3cf",
      "area": "9a0655e39c886017c6c8bff42764185bec68ddf6af69f9fc1e0f4cc6aa8279ee",
      "combined": "9a0655e39c886017c6c8bff42764185bec68ddf6af69f9fc1e0f4cc6aa8279ee",
      "bothOrders": true
    },
    {
      "owner": "city2d-rebuild-game.js",
      "id": "cache-0",
      "kind": "cache",
      "originalStart": 3260,
      "originalEnd": 3310,
      "original": "2bb2943e064655c5eb3303d08755ff2d425b5b04d75a7bbd24f3417b6a5709a9",
      "surface": "920bc533d68224ca02766f1f28197ea64522b93d9f8d209bf4611571e1761eea",
      "area": "120b7b0f52a0cc329d1a39ab09f24574a3c66483609eb0018fd14b9e84274bb7",
      "combined": "66732d36b56a4a8a9961a6ddb0fd104f07cf4299b2f6a7a5cc0d883607814814",
      "bothOrders": true
    },
    {
      "owner": "city2d.js",
      "id": "cache-0",
      "kind": "cache",
      "originalStart": 30280,
      "originalEnd": 31657,
      "original": "6530807145d6754b26d77b929bc9813396c065d1c1eb2ff7afbbf90e9b00fb30",
      "surface": "f98c804014d3e734c234e5b05c99cc58eaaf3be990d4c2f62ee8a87c3870d7c3",
      "area": "8c02c517f6b6c0ac2540a5b8a03aa3ad1b62abf2c46280830a2585aae6456f21",
      "combined": "39a198bba6552f334ac08657043f6eb7d47047d3e28ba26c7c5c218cd29d8a45",
      "bothOrders": true
    },
    {
      "owner": "city2d.js",
      "id": "cache-1",
      "kind": "cache",
      "originalStart": 32713,
      "originalEnd": 34098,
      "original": "98f9be34a82d681ec2dceee02fd2c5dd591d3e2665ce20cdc52a03cdefba6261",
      "surface": "d68e4e648098e29366425609b7071ccec7f1dca289d1eae5e31ae6a18acc2429",
      "area": "c85767602884fb2355383fe9e375b2a745c970dc4117bac03807b6f642099333",
      "combined": "61ecb75b76dddcdb7b50ce2185aa89128188f169c1e7a2210da05abd63e6873f",
      "bothOrders": true
    },
    {
      "owner": "city2d.js",
      "id": "semantic-0",
      "kind": "semantic",
      "originalStart": 765783,
      "originalEnd": 765919,
      "original": "70a0ee92a8e2c48465e636cbd7e431e0be83861151e62cfe5f6f5c1a594f62e7",
      "surface": "70a0ee92a8e2c48465e636cbd7e431e0be83861151e62cfe5f6f5c1a594f62e7",
      "area": "0249c12e07ead5b1da3fcce6f9797d6ef10f34e38cb1e396b34ca3f91a469978",
      "combined": "0249c12e07ead5b1da3fcce6f9797d6ef10f34e38cb1e396b34ca3f91a469978",
      "bothOrders": true
    }
  ],
  "bothOrdersSame": true,
  "exactPackedInverse": true,
  "unchangedOtherModules": 70
};
async function prepareR1263VisualSurfaceWithAreaLabels({originalModules,observed}){
 const surface=await prepareR1263CivilianVisualSurfaceFull({originalModules,observed}),area=await prepareR1263AreaLabels({originalModules,observed}),original=originalModules.get(main);
 const c=await combineAreaEntry(original,surface.modules.get(main),area.modules.get(main),accessEdits,cityEdits);
 const modules=new Map(surface.modules);modules.set(main,c.entry);
 ck(modules.get('worker.js')===surface.modules.get('worker.js')&&area.modules.get('worker.js')===originalModules.get('worker.js'),'worker remains only visual surface approved calendar');
 const b=await summary(originalModules),summ=async m=>{const q=await summary(m);return{roster:q.roster,frame:q.frame,framed:q.framed,changed:q.rows.filter((x,i)=>x.sha!==b.rows[i].sha)}};
 const originalProof={roster:b.roster,frame:b.frame,framed:b.framed},surfaceProof=await summ(surface.modules),areaProof=await summ(area.modules),candidate=await summ(modules);
 const unchangedOtherModules=[...modules].filter(([n,raw])=>n!==main&&n!=='worker.js'&&raw===originalModules.get(n)).length;
 ck(unchangedOtherModules===70&&candidate.changed.length===2,'only modern main and inherited visual parent worker');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original:originalProof,surface:surfaceProof,area:areaProof,candidate,leaves:c.leaves,spanProof:c.spanProof,bothOrdersSame:c.bothOrdersSame,exactPackedInverse:c.exactPackedInverse,unchangedOtherModules};ck(JSON.stringify(proof)===JSON.stringify(expectedVisualSurfaceWithAreaLabels),'exact final complete reviewed-parent artifact');return{modules,proof};
}

export{prepareR1263VisualSurfaceWithAreaLabels,combineAreaEntry,expectedVisualSurfaceWithAreaLabels};
