// Optional visual-only R1263 native walkers + ambient-only + sparse current local artwork.
// All original owner and metadata gates inherited; no other feature or formal activity.
import {prepareR1263AmbientWalkerFull} from './compose-r1263-ambient-walker-full.mjs';
import {prepareR1263SparsePopulation} from './compose-r1263-sparse-local-model-admission.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}
const getSlot=(entry,n)=>{const a=JSON.stringify('/'+n)+':"',p=entry.indexOf(a);ck(p>=0&&entry.lastIndexOf(a)===p,'unique packed '+n);const start=p+a.length,end=entry.indexOf('"',start);return{n,start,end,encoded:entry.slice(start,end)}};


export const expectedR1263VisualMobility=Object.freeze({
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "actual": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "main": "world63-map296-entry.mjs",
  "modules": 72,
  "bindingCount": 91,
  "original": {
    "roster": "db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158",
    "frame": "0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8",
    "framed": 36913936
  },
  "walkerAmbient": {
    "roster": "21090ba95c87e1e9c6302c25c6e2acbecd7822814487559a7ef3f84ce007bcc3",
    "frame": "c1c0d6d4dd78b34f12e01db4de88dcb20df36235a55659fdedb2e846f208b501",
    "framed": 36919624,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2923188,
        "sha": "41d5db952de48e8d40235ce4d435dbd4f358a0064be47b215290f10eb0dd5c35"
      }
    ]
  },
  "sparse": {
    "roster": "370cfaae70d46a5e5633adb187ecf6dc599cc17ae6c43207f2bff283fae7a492",
    "frame": "9e84a786abe8d71fe7c9d9a2d515441602ed3d31aaa091014b3df6620f205c26",
    "framed": 36914356,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2918376,
        "sha": "7a4e5fd2664cf4895dd55ee56217760eed65aff33ae8ffd5a842a67a3d56a6c2"
      }
    ]
  },
  "candidate": {
    "roster": "aca1b7a2bb810de5d2b06510a9bc9abeda2bd2590738fc0dc24a7ff184b0a9a2",
    "frame": "04d4d1e472cf22c29abc259c86aafc3a79d77dc42b7a530f9b2f797be590b24c",
    "framed": 36920036,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2923600,
        "sha": "c07f1b58ade33ee50bf3ee5c0b456bb1599a5eb5ac325b3951b688780462a8d2"
      }
    ]
  },
  "leaves": [
    {
      "name": "city2d-rebuild-population.js",
      "old": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
      "parentWalker": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
      "parentSparse": "58fa331f54c06bbe79e8c91990cc4d6345603b61a5744fa2cb09979872772042",
      "new": "58fa331f54c06bbe79e8c91990cc4d6345603b61a5744fa2cb09979872772042",
      "bytes": 20597,
      "gzip": "9085466b85bd2c64f82fd4cd5ea2b4d8116c6472ac92797e656ad0f33210e692"
    },
    {
      "name": "city2d-rebuild-access.js",
      "old": "4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5",
      "parentWalker": "4b55a8862252392c7cd6f2ec09e73fe1b182d4c5a52ad6bced5ae4c96cd8f0c5",
      "parentSparse": "f57a0d06fa38fba8e747604caf4d82afba18b8ee69dce55e263686070af70928",
      "new": "f57a0d06fa38fba8e747604caf4d82afba18b8ee69dce55e263686070af70928",
      "bytes": 20123,
      "gzip": "f021029399e15918b57ad0d13c6c02af45350be3373698509cde3ed0e5edd92a"
    },
    {
      "name": "city2d-rebuild-game.js",
      "old": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "parentWalker": "379f8f5ae73bd50b5165309bdf0371a5d655cd6d23f3819ce4539cf28b95a119",
      "parentSparse": "96800c2352a4e45ac53a2b625ac1888d5efb203bbb4b802c379026d06951ea0e",
      "new": "8b23ca9ab9cc81bb4a170e257009a5a6716f6b357f4d4eaa1480ee344bbb087d",
      "bytes": 62010,
      "gzip": "601b4065b1db2047e00c0eb550ef19013556435dc2dd3cbf18c27b3ffcc9fac9"
    },
    {
      "name": "city2d.js",
      "old": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "parentWalker": "1acf4c96de25f1abecf4d505f5197adaada18f7d4f0d1502f17ac3ed3b546a8f",
      "parentSparse": "0bd31b5e8a14582a0d35cee9750400e379c648dd3d92b0ec79354e06bb203fa6",
      "new": "d7e6b9214d7608718eeab30e534efc5aedbea5e1b37b0fb3e92c1eed6edd9084",
      "bytes": 962103,
      "gzip": "a83f45c46a1d9103e98a32e077e01636406779ef70590692f99eefc85cdc2fee"
    }
  ],
  "packedInverse": true
});
const main='world63-map296-entry.mjs',ns=['city2d-rebuild-population.js','city2d-rebuild-access.js','city2d-rebuild-game.js','city2d.js'];
const pf='local-sparse-58fa331f54c0',edge=(name,t)=>"'./"+name+'?v='+t+"'",base='retail-current-model-v1-order-6a11b972e8f1';
const gEd=[[edge(ns[0],base),edge(ns[0],base+'-'+pf)],[edge(ns[1],'w63owner3-nation296-building-net-room-4b55a8862252'),edge(ns[1],'w63owner3-nation296-building-net-room-4b55a8862252-'+pf+'-f57a0d06fa38')]];
function edit(s,p){let z=s;for(const[a,b]of p){ck(z.split(a).length===2,'unique span');z=z.replace(a,()=>b)}let inv=z;for(const[a,b]of [...p].reverse())inv=inv.replace(b,()=>a);ck(inv===s,'exact inverse');return z}
function cityPairs(s,gh){const es=s.match(/'\.\/city2d-rebuild-game\.js\?v=[^']+'/g);ck(es?.length===2,'two actual normal/retry game edges');return es.map(o=>[o,o.replace(/(&retry=1)?'$/,(_,r='')=>'-'+pf+'-'+gh.slice(0,12)+r+"'")])}
export async function prepareR1263VisualMobility({originalModules,observed}){
 const p=expectedR1263VisualMobility,[w,d]=await Promise.all([prepareR1263AmbientWalkerFull({originalModules,observed}),prepareR1263SparsePopulation({originalModules,observed})]),original=originalModules.get(main),wa=w.modules.get(main),de=d.modules.get(main);
 const patches=ns.map(n=>getSlot(wa,n)),orig=ns.map(n=>getSlot(original,n)),dl=ns.map(n=>getSlot(de,n)),raw=await Promise.all(patches.map(q=>unpack(q.encoded))),old=await Promise.all(orig.map(q=>unpack(q.encoded))),low=await Promise.all(dl.map(q=>unpack(q.encoded)));
 ck(raw[0]===old[0]&&raw[1]===old[1],'disjoint population and access');ck(edit(old[2],gEd)===low[2],'exact reviewed sparse parent game only cache');
 const ng=edit(raw[2],gEd),ngsha=await sha(ng);ck(edit(old[3],cityPairs(old[3],await sha(low[2])))===low[3],'exact reviewed sparse city only cache');
 const nc=edit(raw[3],cityPairs(raw[3],ngsha)),next=[low[0],low[1],ng,nc];
 for(let i=0;i<4;i++){patches[i].replacement=i<2?dl[i].encoded:await pack(next[i]);ck(await unpack(patches[i].replacement)===next[i],'packed leaf')}
 const leaves=await Promise.all(patches.map(async(q,i)=>({name:q.n,old:await sha(old[i]),parentWalker:await sha(raw[i]),parentSparse:await sha(low[i]),new:await sha(next[i]),bytes:enc.encode(next[i]).length,gzip:await sha(q.replacement)})));
 ck(JSON.stringify(leaves)===JSON.stringify(p.leaves),'actual four combined leaf pins');
 patches.sort((a,b)=>b.start-a.start);let out=wa;for(const q of patches)out=out.slice(0,q.start)+q.replacement+out.slice(q.end);let inv=out;for(const q of [...patches].reverse())inv=inv.slice(0,q.start)+q.encoded+inv.slice(q.start+q.replacement.length);ck(inv===wa,'whole combined-to-2781 inverse');
 const modules=new Map(w.modules);modules.set(main,out);
 for(const n of ['city2d-steering.js','city2d-rebuild-vehicle-resume.js'])ck(getSlot(out,n).encoded===getSlot(original,n).encoded,'original private-car leaf unchanged');
 const b=await summary(originalModules),summ=async m=>{const q=await summary(m);return{roster:q.roster,frame:q.frame,framed:q.framed,changed:q.rows.filter((r,i)=>r.sha!==b.rows[i].sha)}};
 const proof={sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,actual:observed.versionId,main:observed.mainModule,modules:originalModules.size,bindingCount:observed.bindingCount,original:{roster:b.roster,frame:b.frame,framed:b.framed},walkerAmbient:await summ(w.modules),sparse:await summ(d.modules),candidate:await summ(modules),leaves,packedInverse:true};
 ck(JSON.stringify(proof)===JSON.stringify(p),'exact full candidate, two owners and 70 unchanged');return{modules,proof};
}
