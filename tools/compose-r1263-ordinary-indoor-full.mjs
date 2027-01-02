// Independently reviewed ordinary visual/public and ground-floor retail-model source combination.
import{prepareR1263OrdinaryVisualPublicBrakeFull}from'./compose-r1263-ordinary-visual-public-brake-full.mjs';
import{prepareR1263MallClockFull}from'./compose-r1263-mall-common-model.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
const main='world63-map296-entry.mjs',session='city2d-rebuild-session.js',game='city2d-rebuild-game.js',city='city2d.js';
const ordinaryNames=['city2d-formal-local-scene-overlay.js','city2d-rebuild-access.js','city2d-rebuild-exterior.js',game,'city2d-rebuild-population.js',session,'city2d-rebuild-walkers.js','city2d-rebuild-world.js','city2d-vehicles.js',city,'city2d-ambient-motion.js','city2d-society.js'];
const indoorNames=['city2d-sealed-shop-threshold.js','city2d-retail-model-visitors.js','city2d-rebuild-interior3d.js','city2d-rebuild-floor.js','city2d-rebuild-activity.js',session,game,city],allNames=[...new Set([...ordinaryNames,...indoorNames])];
const sharedTargets={ [session]:[['city2d-rebuild-floor.js',1,'-mall-common-v1']], [game]:[['city2d-retail-model-visitors.js',1,'-retail-final-floor-dca836d17b48-mall-common-v1'],['city2d-rebuild-session.js',1,'-mall-common-v1']], [city]:[['city2d-rebuild-game.js',2,'-r1263-retail-final-floor-407f45735545-mall-common-v1']]};
const slot=(s,n)=>{const key=JSON.stringify('/'+n)+':"',i=s.indexOf(key);ck(i>=0&&s.lastIndexOf(key)===i,'unique packed '+n);const start=i+key.length,end=s.indexOf('"',start);return{name:n,start,end,encoded:s.slice(start,end)}};
function transform(raw,edits){let out=raw;const ordered=edits.slice().sort((a,b)=>a.start-b.start);let last=0;for(const x of ordered){ck(x.start>=last&&x.end>=x.start&&raw.slice(x.start,x.end)===x.old,'exact nonoverlap source span');last=x.end;}for(const x of ordered.slice().reverse())out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inv=out;for(const x of ordered){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact inverse span');inv=inv.slice(0,x.start)+x.old+inv.slice(x.start+x.replacement.length)}ck(inv===raw,'whole exact inverse');return out}
function packed(owner,values){return transform(owner,Object.entries(values).map(([n,replacement])=>({...slot(owner,n),old:slot(owner,n).encoded,replacement})))}
function split(raw,targets){
 const spans=[];for(const [target,count,suffix]of targets){const key="'./"+target+'?v=';let at=0,i=0;while((at=raw.indexOf(key,at))>=0){const start=at+key.length,end=raw.indexOf("'",start),value=raw.slice(start,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(value),'exact original cache token');spans.push({id:target+':'+i++,target,suffix,start,end,value});at=end+1}ck(i===count,'exact edge cardinality '+target)}
 spans.sort((a,b)=>a.start-b.start);const pieces=[];let at=0;for(const e of spans){ck(e.start>=at,'disjoint cache ranges');pieces.push(raw.slice(at,e.start));at=e.end}pieces.push(raw.slice(at));return{pieces,spans};
}
const join=(pieces,values)=>pieces.map((x,i)=>x+(values[i]??'')).join('');
const token=(value,suffix)=>value.replace(/(&retry=1)?$/,(_,r='')=>suffix+r);
async function mergeShared(name,original,ordinary,indoor){
 const targets=sharedTargets[name],o=split(original,targets),a=split(ordinary,targets),b=split(indoor,targets),ids=p=>p.spans.map(x=>x.id).join();
 ck(ids(o)===ids(a)&&ids(o)===ids(b)&&o.pieces.every((x,i)=>x===b.pieces[i]),'indoor parent cache-only and same edge order');
 const values=o.spans.map((x,i)=>{const y=a.spans[i],z=b.spans[i],base=x.value.split('&')[0],parent=y.value.split('&')[0];ck((parent===base||parent.startsWith(base+'-'))&&x.value.endsWith('&retry=1')===y.value.endsWith('&retry=1')&&z.value===token(x.value,x.suffix)&&!parent.includes('mall-common-v1')&&!parent.includes('retail-final-floor-'),'exact original cache base, parent tag additions, and unchanged retry');return token(y.value,x.suffix)});
 const forward=transform(ordinary,a.spans.map((x,i)=>({start:x.start,end:x.end,old:x.value,replacement:values[i]})));
 const reverse=join(b.pieces.map((x,i)=>{ck(x===o.pieces[i],'exact original indoor gaps');return a.pieces[i]}),b.spans.map((x,i)=>{ck(x.value===token(o.spans[i].value,x.suffix),'actual indoor stamp');return token(a.spans[i].value,x.suffix)}));
 ck(reverse===forward,'both logical orders identical');
 const c=split(forward,targets);ck(a.pieces.every((x,i)=>x===c.pieces[i])&&c.spans.every((x,i)=>x.value===values[i]),'all unrelated ordinary native/area/brake source exact');
 const remove=(x,i)=>{const old=a.spans[i].value,expected=token(old,x.suffix);ck(x.value===expected,'one exact canonical added tag');return old};
 ck(join(c.pieces,c.spans.map(remove))===ordinary&&join(o.pieces,c.spans.map((x,i)=>{remove(x,i);return token(o.spans[i].value,x.suffix)}))===indoor,'exact full raw inverse to both parents');
 const proof=[];for(let i=0;i<values.length;i++)proof.push({owner:name,target:o.spans[i].target,original:await sha(o.spans[i].value),ordinary:await sha(a.spans[i].value),indoor:await sha(b.spans[i].value),combined:await sha(values[i]),suffix:o.spans[i].suffix,retry:values[i].endsWith('&retry=1'),bothOrders:true});
 return{raw:forward,proof};
}
async function combineOrdinaryIndoorEntries(original,ordinary,indoor){
 for(const [p,names] of [[ordinary,ordinaryNames],[indoor,indoorNames]])ck(packed(original,Object.fromEntries(names.map(n=>[n,slot(p,n).encoded])))===p,'exact parent only declared original packed slots');
 const final={},edges=[];for(const n of allNames){const x=ordinaryNames.includes(n),y=indoorNames.includes(n);if(x&&y){ck(Object.hasOwn(sharedTargets,n),'only declared shared cache owners');const [a,b,c]=await Promise.all([original,ordinary,indoor].map(s=>unpack(slot(s,n).encoded))),p=await mergeShared(n,a,b,c);final[n]=await pack(p.raw);ck(await unpack(final[n])===p.raw,'exact packed merged leaf');edges.push(...p.proof)}else{const owner=x?ordinary:indoor,other=x?indoor:ordinary;ck(slot(other,n).encoded===slot(original,n).encoded,'independent parent slot unchanged');final[n]=slot(owner,n).encoded}}
 const entry=packed(original,final);for(const p of [ordinary,indoor])ck(packed(p,Object.fromEntries(allNames.filter(n=>slot(p,n).encoded!==final[n]).map(n=>[n,final[n]])))===entry,'both actual packed parent orders identical');
 const leaves=[];for(const n of allNames){const q=slot(original,n);leaves.push({name:n,start:q.start,end:q.end,originalEncoded:await sha(q.encoded),candidateEncoded:await sha(final[n]),originalRaw:await sha(await unpack(q.encoded)),candidateRaw:await sha(await unpack(final[n]))})}
 for(const n of ['city2d-steering.js','city2d-rebuild-vehicle-resume.js'])ck(slot(entry,n).encoded===slot(original,n).encoded,'private car B excluded');
 return{entry,leaves,edges,bothOrdersSame:true,exactPackedInverse:true};
}

async function summary(mods){const rows=[];for(const [name,raw]of [...mods].sort((a,b)=>a[0].localeCompare(b[0],'en'))){ck(typeof raw==='string','actual text module');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}const heads=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((s,x,i)=>s+x.bytes+heads[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(heads[i],pos);pos+=heads[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:pos}}
const expectedR1263OrdinaryIndoor={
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
  "ordinary": {
    "roster": "5df04775c91866b8a38aa4b5f7111229d45abaa2547468bb8370a4882c12908e",
    "frame": "f7a3ccea8407b6e7c8bed1dd742646184cbec49f871aa32832f2d15d584a35b7",
    "framed": 36927046,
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
        "bytes": 2929392,
        "sha": "6976c70ff67f36d3204e5d319928d5314d537f71a18f2d9fa9f1b9fc789a4d18"
      },
      {
        "name": "world63-statistics-runtime.mjs",
        "bytes": 553416,
        "sha": "d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8"
      }
    ]
  },
  "indoor": {
    "roster": "6c29008382b6df99447eeb1a1b582c4da4d741ecfa147d0330f7d8d53348672e",
    "frame": "3bffb00eb1cecb00c4b679c4dd418e30d99ec88225a702eb3328f03f7e3220bf",
    "framed": 36915532,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2919552,
        "sha": "f1fb10f79a31fc8bfa58263d14617b0d692da0c0290082bff4ac833c58d35675"
      }
    ]
  },
  "candidate": {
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
  "leaves": [
    {
      "name": "city2d-formal-local-scene-overlay.js",
      "start": 672016,
      "end": 682680,
      "originalEncoded": "5f8ba831610e690462376a80fb61a9a55b705263f3b29f2b29f7eff11720668d",
      "candidateEncoded": "9374c9a46bd00863001ce988cf67dac8cc15691d077fca5e91fd148481a3ae2d",
      "originalRaw": "d95724bdc1a6383d5739ea76f3541961cd0f21d985dc2989cc6566851362acd7",
      "candidateRaw": "815c955241ecc1d60c80f64806da352dbffae9f5fd154fec22827eac136f6261"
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
      "candidateEncoded": "142e0c3aa88c7ba1c2937b805fe7b99b40bb022dfc4ad19aacd35fcf7db9c9a2",
      "originalRaw": "968b2056316d8ed76b7e41698e43a25bb6f250698e56f336db942bb1c453a071",
      "candidateRaw": "f6460e3b231ab53caabfbae8dd5290cdc6ebd11c91377b6f251e3b2d8d99ca52"
    },
    {
      "name": "city2d-rebuild-game.js",
      "start": 1017363,
      "end": 1044175,
      "originalEncoded": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
      "candidateEncoded": "1d3974d791f7d06fcf9081bdbf03392ae8d415e50372847d74cda8f8021424a0",
      "originalRaw": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidateRaw": "494420b8c7841d9058e907c3b1bcb84e996d01abffc1ca647237bbc7fe390f7e"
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
      "name": "city2d-rebuild-session.js",
      "start": 1325109,
      "end": 1384701,
      "originalEncoded": "3999b59d6702b2e2cd2d01ec10cdf905acd189355e49a68164ca43323da71fc0",
      "candidateEncoded": "2eb35284d65c653a2a759f438d94fd6fbdb031bf9f98b894d5f1f3dc3d7eacfa",
      "originalRaw": "bff302cd8f89a4ef4b836cc032238f8249aaa6045c5f631d126a93b554aaee9b",
      "candidateRaw": "a1638e20baf079315847b33c4cbb4cf2a4ad0ff5b7c9a72a69d84f6b2da9fc6f"
    },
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
      "name": "city2d-rebuild-world.js",
      "start": 1426381,
      "end": 1435533,
      "originalEncoded": "40e85db43fd247506ca13cced3eda719ba9532162e6960ce1de670ac4608f36f",
      "candidateEncoded": "040e38096bdc23303287fba260a622bdeca929719428b7b8bdb643c2ef2ecb9e",
      "originalRaw": "a1418bcc44ccd575f85cdc9bdcec63d2e456a771991d62b18727c9c16f701e45",
      "candidateRaw": "3950d6a9738a7467bd381bca53fb134309b8fd4335946d36f175d85a5d17cbd4"
    },
    {
      "name": "city2d-vehicles.js",
      "start": 1946351,
      "end": 1963219,
      "originalEncoded": "2802dc89759487818de235b0b35a47f0afb78f6c2e21e311258fc4d885a4d559",
      "candidateEncoded": "f54d5fe7eb55ac6fbc7e74d8086eb5bf4b9d9d3b4e38f540d3e56ef2709f06af",
      "originalRaw": "4b4ea26b8a2093bd2cddd7c424488cdd6379b962e867dda0fbc943f1f5daa1ce",
      "candidateRaw": "9b5952470a5ede566bd0207e3e8e0cd8bc0ec6359a5a4eae3c5f7b39c09016d1"
    },
    {
      "name": "city2d.js",
      "start": 1967550,
      "end": 2382394,
      "originalEncoded": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
      "candidateEncoded": "096ce61dd876fa81cffc983b48b891a850b0d86c9f0d1313a620bc53bebbff39",
      "originalRaw": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidateRaw": "bdcff5ae30e60b91a768ef383468e55887c17f7c9b6d966c1e878a77c177a1cc"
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
      "name": "city2d-society.js",
      "start": 2562845,
      "end": 2737153,
      "originalEncoded": "626702331c472c5e5899d3012a9e5075201d11d2df0aa7151a3b8cee006cd603",
      "candidateEncoded": "3235e7281ad1f43f2ef4ea2d4e2cb639dddfce2d2852c70dce86320fd406d1cd",
      "originalRaw": "e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e",
      "candidateRaw": "a478fdc7781b2e2b40e92b65a1efd3a7f6bb3be3a2f85fc3ac5802fe367df6d7"
    },
    {
      "name": "city2d-sealed-shop-threshold.js",
      "start": 2527981,
      "end": 2534049,
      "originalEncoded": "2790d942518c597fdf0049fc97a9b72c309cf9b3cf330a9ad6d906ed31188b0a",
      "candidateEncoded": "15d721422c13b6358487b8c1cc72711cd5a034ca7fcf69ee09eac4d7d037b40a",
      "originalRaw": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289",
      "candidateRaw": "72ba83d6f67a2248f94b4a9fe4292eedad1292dbb1479d7ac57858a0db582b6a"
    },
    {
      "name": "city2d-retail-model-visitors.js",
      "start": 2521627,
      "end": 2527943,
      "originalEncoded": "85f0566a50a2a7b66ae8ed4fd9efda97efa43f99954fa3ad410bca21aa2b2469",
      "candidateEncoded": "07560585e9b64206b2d554bcd2e9638525e13ee4979c7512fb16bc0aa4790b01",
      "originalRaw": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "candidateRaw": "1f1cea228763b2d839552424196c7d2573064f63cbbdddd44b539ea2fdef9132"
    },
    {
      "name": "city2d-rebuild-interior3d.js",
      "start": 1103832,
      "end": 1117216,
      "originalEncoded": "f8bf62eb9cffbbf3d0b37108b19c15518358bda76c56addb90f9bd35940b76b7",
      "candidateEncoded": "8db3349bfea9f216b8a3adadb02c3be38f0918fc626b25dd70795ad0866b609e",
      "originalRaw": "847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4",
      "candidateRaw": "407608af1df8174ec6963adcb33c48a031bec2b06b6071a47f5da187788601f7"
    },
    {
      "name": "city2d-rebuild-floor.js",
      "start": 1011266,
      "end": 1017334,
      "originalEncoded": "6a3038d443a23b8660dd067b402f240888331bf64f31a5d89540169be64e737a",
      "candidateEncoded": "d461976f5fc76075fccaefb1be350831790ab2f36552b3f22456a0036dc0b4ef",
      "originalRaw": "b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3",
      "candidateRaw": "89f1ff43b640b6b4905bb3eba26748b14d546d9a972fa7037e45c7bcbcd9a859"
    },
    {
      "name": "city2d-rebuild-activity.js",
      "start": 744574,
      "end": 751470,
      "originalEncoded": "037888db5317f28d154501378f3509d89a6fa33084f02c2a1cf5b9133ab159a6",
      "candidateEncoded": "3e686b5bd051485ba2066bfbaf10142aa6bdfa67e6a76ebb8ef8950e8dbc908b",
      "originalRaw": "210b7c243c6b55e80a1140c52a868a7abd9bd1cba8788c2ed04dc3eb5cce1dc5",
      "candidateRaw": "e3f2b6ace3fa2fae65fc7ab8838c182b8a333aaaecbdf23a65375a6916b4e1b7"
    }
  ],
  "edges": [
    {
      "owner": "city2d-rebuild-game.js",
      "target": "city2d-rebuild-session.js",
      "original": "6439c0d50fe75fbcbb9cb4f2c5250c9d68c85fa4a2a9b2e36893f549d390a2b4",
      "ordinary": "6422d30b13b3a6fffccb65de4868dd6d7a7425538775f6e7a0322eab6fa2faf7",
      "indoor": "3e6422ce9b05776e4a496b429ade134ba7cfa194cbdadb6077037d261453341e",
      "combined": "809abc2a7f135cd757e0f79ed0bb93e428118c334e9ad9680e92362145e41618",
      "suffix": "-mall-common-v1",
      "retry": false,
      "bothOrders": true
    },
    {
      "owner": "city2d-rebuild-game.js",
      "target": "city2d-retail-model-visitors.js",
      "original": "bf912d65b8c8a7fa52881068ab1e670d323ad64bbf2535226acd2cbacd47ee0b",
      "ordinary": "bf912d65b8c8a7fa52881068ab1e670d323ad64bbf2535226acd2cbacd47ee0b",
      "indoor": "d74f6b120882ec5f5fae261145bf09c08828a40049ee85b2f03816ad1eba0fb0",
      "combined": "d74f6b120882ec5f5fae261145bf09c08828a40049ee85b2f03816ad1eba0fb0",
      "suffix": "-retail-final-floor-dca836d17b48-mall-common-v1",
      "retry": false,
      "bothOrders": true
    },
    {
      "owner": "city2d-rebuild-session.js",
      "target": "city2d-rebuild-floor.js",
      "original": "574be58b73245f69129591031b53caaed6b6bfd4ec859406b50728fc3bfba856",
      "ordinary": "574be58b73245f69129591031b53caaed6b6bfd4ec859406b50728fc3bfba856",
      "indoor": "c09462388103c1cf066b193384f5120506ca00e099cf65508ac815458cf1d61a",
      "combined": "c09462388103c1cf066b193384f5120506ca00e099cf65508ac815458cf1d61a",
      "suffix": "-mall-common-v1",
      "retry": false,
      "bothOrders": true
    },
    {
      "owner": "city2d.js",
      "target": "city2d-rebuild-game.js",
      "original": "6530807145d6754b26d77b929bc9813396c065d1c1eb2ff7afbbf90e9b00fb30",
      "ordinary": "d3d5536741ed7c005c10fb64ff49f080c8c7716a5d0f71cd05fab05f7dd7348e",
      "indoor": "048b2ffbaffdb257464757c9ffec513070847f6b9292d429cd6b632e653b53ac",
      "combined": "4d8cb9a7560b86e21708950099a8925ffeb0938d102651845da86f4c63cd39b7",
      "suffix": "-r1263-retail-final-floor-407f45735545-mall-common-v1",
      "retry": false,
      "bothOrders": true
    },
    {
      "owner": "city2d.js",
      "target": "city2d-rebuild-game.js",
      "original": "98f9be34a82d681ec2dceee02fd2c5dd591d3e2665ce20cdc52a03cdefba6261",
      "ordinary": "1e76f8e32829c1fc3d7a91df580194370a5ead93480916bfe6cb038023f8c628",
      "indoor": "5e4ca8444fc1d875f12615a02abfd3fa3196d9da8a36cd1eb7974c0c4ee16d6a",
      "combined": "fcd9bb54b7f0f585a56ffa0cf4f84e9d050741863b38311ab0f6c30146c369e8",
      "suffix": "-r1263-retail-final-floor-407f45735545-mall-common-v1",
      "retry": true,
      "bothOrders": true
    }
  ],
  "bothOrdersSame": true,
  "exactPackedInverse": true,
  "unchangedOtherModules": 68,
  "sourceFloorLevel": 1
};
async function prepareR1263OrdinaryIndoorFull({originalModules,observed,planRaw}){
 const ordinary=await prepareR1263OrdinaryVisualPublicBrakeFull({originalModules,observed,planRaw}),indoor=await prepareR1263MallClockFull({originalModules,observed}),original=originalModules.get(main),q=await combineOrdinaryIndoorEntries(original,ordinary.modules.get(main),indoor.modules.get(main)),modules=new Map(ordinary.modules);modules.set(main,q.entry);
 ck([...indoor.modules].filter(([n,raw])=>n!==main&&raw===originalModules.get(n)).length===71,'indoor parent changes modern source only');
 const b=await summary(originalModules),summ=async m=>{const x=await summary(m);return{roster:x.roster,frame:x.frame,framed:x.framed,changed:x.rows.filter((r,i)=>r.sha!==b.rows[i].sha)}};
 const o={roster:b.roster,frame:b.frame,framed:b.framed},ordinaryProof=await summ(ordinary.modules),indoorProof=await summ(indoor.modules),candidate=await summ(modules);
 const unchangedOtherModules=[...modules].filter(([n,raw])=>raw===originalModules.get(n)).length;ck(unchangedOtherModules===68&&candidate.changed.length===4&&[...modules].every(([n,raw])=>n===main||raw===ordinary.modules.get(n)),'only modern entry changes vs reviewed ordinary parent, 68 original other modules');
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,metadata:observed,original:o,ordinary:ordinaryProof,indoor:indoorProof,candidate,leaves:q.leaves,edges:q.edges,bothOrdersSame:q.bothOrdersSame,exactPackedInverse:q.exactPackedInverse,unchangedOtherModules,sourceFloorLevel:1};ck(JSON.stringify(proof)===JSON.stringify(expectedR1263OrdinaryIndoor),'exact independently reproduced final full artifact');return{modules,proof};
}

export{prepareR1263OrdinaryIndoorFull,combineOrdinaryIndoorEntries,expectedR1263OrdinaryIndoor};