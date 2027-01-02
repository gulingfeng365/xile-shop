// Optional, source-only R1263 visual combination. Neither independent parent is required to publish with the other.
import {prepareR1263VisualMobility} from './compose-r1263-related-visual-mobility-full.mjs';
import {prepareR1263NativeAppearanceFull} from './compose-r1263-native-appearance-full.mjs';
import {stageR1263NativeDoorPhaseLeaf} from './compose-r1263-native-door-phase.mjs';
import {nativeAppearancePairs} from './compose-r1263-native-roster-appearance.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)};
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async x=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async x=>{const a=new Uint8Array(await new Response(new Blob([enc.encode(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<a.length;i+=32768)b+=String.fromCharCode(...a.slice(i,i+32768));return btoa(b)};
const getSlot=(entry,n)=>{const key=JSON.stringify('/'+n)+':"',i=entry.indexOf(key);ck(i>=0&&entry.lastIndexOf(key)===i,'unique packed '+n);const start=i+key.length,end=entry.indexOf('"',start);return{name:n,start,end,encoded:entry.slice(start,end)}};
const rawLeaf=async(entry,n)=>unpack(getSlot(entry,n).encoded);
function editor(original){
 let value=original;const ops=[];
 function span(start,end,replacement){const old=value.slice(start,end);ck(start>=0&&end>=start&&end<=value.length,'valid span');value=value.slice(0,start)+replacement+value.slice(end);ops.push({start,old,replacement});}
 function one(old,replacement){const start=value.indexOf(old);ck(start>=0&&value.lastIndexOf(old)===start,'unique reviewed logical span '+old.slice(0,80));span(start,start+old.length,replacement)}
 function cacheEdges(path){const prefix="'./"+path+"?v=";let at=0,out=[];while((at=value.indexOf(prefix,at))>=0){const start=at+prefix.length,end=value.indexOf("'",start),old=value.slice(start,end);ck(/^[A-Za-z0-9.=&-]+$/.test(old),'actual cache token '+path);out.push({start,end,old});at=end+1}return out}
 function appendCache(path,tag,count){const es=cacheEdges(path);ck(es.length===count,'exact cache edge count '+path);for(const x of es.reverse()){const replacement=x.old.includes('&retry=1')?x.old.replace('&retry=1','-'+tag+'&retry=1'):x.old+'-'+tag;span(x.start,x.end,replacement)}}
 function matchCache(path,target,count){const es=cacheEdges(path),ts=(()=>{const t=editor(target);return t.cacheEdges(path)})();ck(es.length===count&&ts.length===count,'exact canonical cache edge count '+path);for(let i=es.length-1;i>=0;i--){ck(es[i].old.includes('&retry=1')===ts[i].old.includes('&retry=1'),'same normal/retry cache class');span(es[i].start,es[i].end,ts[i].old)}}
 function finish(){let inv=value;for(const x of [...ops].reverse()){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'recorded source inverse span');inv=inv.slice(0,x.start)+x.old+inv.slice(x.start+x.replacement.length)}ck(inv===original,'complete source inverse');return value}
 return{one,span,appendCache,matchCache,cacheEdges,finish,current:()=>value,ops};
}
async function packSlots(owner,replacements){
 const edits=[];for(const [name,r]of Object.entries(replacements)){const slot=getSlot(owner,name),encoded=r.encoded??await pack(r.raw);ck(await unpack(encoded)===(r.raw??await unpack(encoded)),'packed leaf roundtrip');edits.push({...slot,replacement:encoded})}
 edits.sort((a,b)=>b.start-a.start);let out=owner;for(const x of edits)out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inv=out;for(const x of [...edits].reverse()){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'packed exact inverse span');inv=inv.slice(0,x.start)+x.encoded+inv.slice(x.start+x.replacement.length)}ck(inv===owner,'whole packed inverse');for(const x of edits)ck(getSlot(out,x.name).encoded===x.replacement,'exact packed candidate');return{entry:out,edits};
}
const names={walker:'city2d-rebuild-walkers.js',game:'city2d-rebuild-game.js',city:'city2d.js',ambient:'city2d-ambient-motion.js',population:'city2d-rebuild-population.js',access:'city2d-rebuild-access.js',society:'city2d-society.js'};
const main='world63-map296-entry.mjs',appearanceTag='native-roster-appearance-v1',sparseTag='local-sparse-58fa331f54c0',phaseTag='native-door-phase-v1',ambientTag='r1263-measured-turn-lifecycle-ed90dece800e';
const edge=(name,t)=>"'./"+name+'?v='+t+"'",base='retail-current-model-v1-order-6a11b972e8f1';
const sparseGamePairs=[[edge(names.population,base),edge(names.population,base+'-'+sparseTag)],[edge(names.access,'w63owner3-nation296-building-net-room-4b55a8862252'),edge(names.access,'w63owner3-nation296-building-net-room-4b55a8862252-'+sparseTag+'-f57a0d06fa38')]];
async function buildCombined({originalEntry,mobilityEntry,appearanceEntry,v4Semantic,appearancePairs}){
 const shared=[names.walker,names.game,names.city],parent={},old={},app={},final={},leafProof=[];
 for(const n of shared){old[n]=await rawLeaf(originalEntry,n);parent[n]=await rawLeaf(mobilityEntry,n);app[n]=await rawLeaf(appearanceEntry,n)}
 for(const n of shared){const e=editor(parent[n]);for(const [a,b]of appearancePairs[n])e.one(a,b);
  if(n===names.game)e.appendCache(names.walker,appearanceTag+'-'+(await sha(final[names.walker])).slice(0,12),1);
  if(n===names.city)e.appendCache(names.game,appearanceTag+'-'+(await sha(final[names.game])).slice(0,12),2);
  final[n]=e.finish();
 }
 // Opposite source order. The two helper declarations share the original
 // export anchor; preserve the mobility helper first in one exact canonical
 // order, with the complete appearance declaration immediately following.
 // Their suspend hooks also share a prefix; insert the verified original
 // mobility delta around the already-existing appearance revocation.
 for(const n of shared){const r=editor(app[n]);for(const [a,b]of v4Semantic[n]){
   if(n===names.walker&&a==='export function createRebuildWalkers({ground,person,pin}={}) {'){
    const q=appearancePairs[n].find(x=>x[0]===a);ck(q&&b.endsWith(a),'two exact helper anchors');r.one(q[1],b.slice(0,-a.length)+q[1]);
   }else if(n===names.walker&&a.startsWith('  function suspend(){')){
    const q=appearancePairs[n].find(x=>x[0].startsWith('  function suspend(){'));ck(q&&a.includes(q[0])&&b.includes(q[0]),'exact shared suspend prefix');r.one(a.replace(q[0],q[1]),b.replace(q[0],q[1]));
   }else r.one(a,b);
  }
  if(n===names.game){for(const [a,b]of sparseGamePairs)r.one(a,b);r.matchCache(names.walker,final[n],1)}
  if(n===names.city){r.appendCache(names.society,phaseTag,1);r.appendCache(names.ambient,ambientTag,2);r.matchCache(names.game,final[n],2)}
  ck(r.finish()===final[n],'dual logical source orders exact '+n);
  leafProof.push({name:n,original:await sha(old[n]),mobility:await sha(parent[n]),appearance:await sha(app[n]),combined:await sha(final[n]),bytes:enc.encode(final[n]).length,forwardInverse:true,reverseInverse:true,dualOrder:true});
 }
 // Forward packed inverse to the exact #2787 parent.
 const forward=await packSlots(mobilityEntry,Object.fromEntries(shared.map(n=>[n,{raw:final[n]}])));
 // Reverse packed inverse to the exact #2786 parent; only the already
 // reviewed mobility parent leaves outside the appearance set are copied.
 const unshared=[names.society,names.ambient,names.population,names.access],union=[...shared,...unshared],reverse=await packSlots(appearanceEntry,Object.fromEntries(union.map(n=>[n,{encoded:getSlot(forward.entry,n).encoded}])));
 ck(reverse.entry===forward.entry,'both complete packed orders byte-identical');
 for(const n of unshared)ck(getSlot(forward.entry,n).encoded===getSlot(mobilityEntry,n).encoded,'unchanged reviewed mobility leaf '+n);
 for(const n of ['city2d-steering.js','city2d-rebuild-vehicle-resume.js'])ck(getSlot(forward.entry,n).encoded===getSlot(originalEntry,n).encoded,'original private-car B excluded '+n);
 const cacheEdges=[];for(const [name,path,count]of [[names.game,names.walker,1],[names.city,names.game,2]]){const parents=editor(parent[name]).cacheEdges(path),next=editor(final[name]).cacheEdges(path);ck(parents.length===count&&next.length===count,'shared cache proof');for(let i=0;i<count;i++){const suffix=path===names.walker?appearanceTag+'-'+(await sha(final[names.walker])).slice(0,12):appearanceTag+'-'+(await sha(final[names.game])).slice(0,12),expected=parents[i].old.includes('&retry=1')?parents[i].old.replace('&retry=1','-'+suffix+'&retry=1'):parents[i].old+'-'+suffix;ck(next[i].old===expected,'append exact parent cache');cacheEdges.push({owner:name,path,prior:await sha(parents[i].old),next:await sha(expected),suffix,retainedAllParentTags:true,retry:expected.endsWith('&retry=1')})}}
 return{entry:forward.entry,leaves:final,leafProof,cacheEdges,union,packedInverseMobility:true,packedInverseAppearance:true,bothOrdersSame:true};
}
async function summary(mods){const rows=await Promise.all([...mods].sort((a,b)=>a[0].localeCompare(b[0],'en')).map(async([name,raw])=>({name,bytes:enc.encode(raw).length,sha:await sha(raw)}))),headers=rows.map(x=>enc.encode(JSON.stringify([x.name,x.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,x,i)=>n+x.bytes+headers[i].length,0),frame=new Uint8Array(size);let pos=0;for(let i=0;i<rows.length;i++){const b=enc.encode(mods.get(rows[i].name));frame.set(headers[i],pos);pos+=headers[i].length;frame.set(b,pos);pos+=b.length}return{rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(frame),framed:size}}

export const expectedVisualMobilityAppearance={
  "sourceOnly": true,
  "mayDeploy": false,
  "officialAcceptance": false,
  "formalWrites": 0,
  "actual": "4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf",
  "main": "world63-map296-entry.mjs",
  "modules": 72,
  "bindingCount": 91,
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
  "mobility": {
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
  "appearance": {
    "roster": "db55fb99c543ddc6c0a92f3516bbac00dd360024ba54676489174de1adf95f81",
    "frame": "c8af1f4f3703c459542ec27b9f0eedf8ab5c52d4846d7d90cbc4ce6ae7f468fd",
    "framed": 36916656,
    "changed": [
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2920676,
        "sha": "17d9fd5a60a57921a20a523c82501471347866c66ffff38c15da1ec654c9dfc6"
      }
    ]
  },
  "candidate": {
    "roster": "5614890ec0f67d3edac098f7f71955ec168ad5e938f32dd419cf17fd8974535a",
    "frame": "93a8d8cafb85f931b553afcd31ecdb6f68ea25a7113712d592078aa1766ed087",
    "framed": 36922756,
    "changed": [
      {
        "name": "worker.js",
        "bytes": 5824402,
        "sha": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392"
      },
      {
        "name": "world63-map296-entry.mjs",
        "bytes": 2926320,
        "sha": "d2f261868f747f317b4fbfcc37e8460a40a1901858a015d33ac0e6f149cb8334"
      }
    ]
  },
  "leafProof": [
    {
      "name": "city2d-rebuild-walkers.js",
      "original": "f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56",
      "mobility": "42dd6b2f9b4a5840252d8cc0d53a5fc26b6e1d28e7c6ec52376be3a0e5fb225e",
      "appearance": "4e2fae2cf26c99112c94213d7241d97263f4c207884c396833fb33cac33e5575",
      "combined": "528010ff9753756ef6c28ef05e2808c5c0ffcddc6c9a3e344d98263ea61caedd",
      "bytes": 25098,
      "forwardInverse": true,
      "reverseInverse": true,
      "dualOrder": true
    },
    {
      "name": "city2d-rebuild-game.js",
      "original": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "mobility": "8b23ca9ab9cc81bb4a170e257009a5a6716f6b357f4d4eaa1480ee344bbb087d",
      "appearance": "8929e8b8a4623d78ae6af8955f5e89c76fffd99f1db91eecb9eaa0bff2696e2f",
      "combined": "2bbe05c3ec10bf5a729f3d445dcd661f7f9d7f852261e11f3975e1d77685eb53",
      "bytes": 64286,
      "forwardInverse": true,
      "reverseInverse": true,
      "dualOrder": true
    },
    {
      "name": "city2d.js",
      "original": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "mobility": "d7e6b9214d7608718eeab30e534efc5aedbea5e1b37b0fb3e92c1eed6edd9084",
      "appearance": "625edc4c2a15bca19bab8198fdacf1769631a31ab73dc6f29f79bfc1a5971e03",
      "combined": "66eadd34991a362931e04605589fb026c7cddb15e858f455f348a3013fe97f8d",
      "bytes": 962876,
      "forwardInverse": true,
      "reverseInverse": true,
      "dualOrder": true
    }
  ],
  "cacheEdges": [
    {
      "owner": "city2d-rebuild-game.js",
      "path": "city2d-rebuild-walkers.js",
      "prior": "b44abbb2f7f481f6f19635e45a08cc86d6652b66b173c77dc059e3ec79dc47b2",
      "next": "ca9520888065db0d7bd9c087977080850d90e35cb1de4222bbcbca474d944602",
      "suffix": "native-roster-appearance-v1-528010ff9753",
      "retainedAllParentTags": true,
      "retry": false
    },
    {
      "owner": "city2d.js",
      "path": "city2d-rebuild-game.js",
      "prior": "50d57b5493651f095d80376f87a94e5d7aab561ebc727b4aa05947d56f86bd6d",
      "next": "1a82334166fe3991e05a49eb588792ced4b647399510a8f35bdd8f3b99383258",
      "suffix": "native-roster-appearance-v1-2bbe05c3ec10",
      "retainedAllParentTags": true,
      "retry": false
    },
    {
      "owner": "city2d.js",
      "path": "city2d-rebuild-game.js",
      "prior": "637d0c9dda3eeb7be9748a8213e81af60cf7238c84b4cb70cc3090ba9bba623b",
      "next": "4e5fdf8036571f3dcf7a3e2f954219b45d41eeb43333b23ab6ec6a34e8b71909",
      "suffix": "native-roster-appearance-v1-2bbe05c3ec10",
      "retainedAllParentTags": true,
      "retry": true
    }
  ],
  "union": [
    "city2d-rebuild-walkers.js",
    "city2d-rebuild-game.js",
    "city2d.js",
    "city2d-society.js",
    "city2d-ambient-motion.js",
    "city2d-rebuild-population.js",
    "city2d-rebuild-access.js"
  ],
  "packedInverseMobility": true,
  "packedInverseAppearance": true,
  "bothOrdersSame": true,
  "privateCarBExcluded": true,
  "unchangedOtherModules": 70
};
export async function prepareR1263VisualMobilityAppearanceFull({originalModules,observed}){
 const d=expectedVisualMobilityAppearance, originalEntry=originalModules.get(main);
 const mobility=await prepareR1263VisualMobility({originalModules,observed}),appearance=await prepareR1263NativeAppearanceFull({originalModules,observed});
 const v4Semantic={};
 for(const name of [names.walker,names.game,names.city]){
   const original=await rawLeaf(originalEntry,name),staged=stageR1263NativeDoorPhaseLeaf(name,original);
   v4Semantic[name]=staged.edits.filter(e=>name===names.walker||(name===names.game?e.old.startsWith("sampler.sample("):e.old.includes("const npcFrame="))).map(e=>[e.old,e.replacement]);
 }
 const c=await buildCombined({originalEntry,mobilityEntry:mobility.modules.get(main),appearanceEntry:appearance.modules.get(main),v4Semantic,appearancePairs:nativeAppearancePairs});
 const modules=new Map(mobility.modules);modules.set(main,c.entry);
 const base=await summary(originalModules),summ=async m=>{const x=await summary(m);return{roster:x.roster,frame:x.frame,framed:x.framed,changed:x.rows.filter((r,i)=>r.sha!==base.rows[i].sha)}};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const original={roster:base.roster,frame:base.frame,framed:base.framed},m=await summ(mobility.modules),a=await summ(appearance.modules),candidate=await summ(modules);
 const unchangedOtherModules=[...modules].filter(([name,raw])=>name!==main&&name!=='worker.js'&&raw===originalModules.get(name)).length;
 ck(same(original,d.original)&&same(m,d.mobility)&&same(a,d.appearance)&&same(candidate,d.candidate)&&same(c.leafProof,d.leafProof)&&same(c.cacheEdges,d.cacheEdges)&&same(c.union,d.union)&&c.packedInverseMobility&&c.packedInverseAppearance&&c.bothOrdersSame&&unchangedOtherModules===70&&originalModules.get('worker.js')===appearance.modules.get('worker.js')&&modules.get('worker.js')===mobility.modules.get('worker.js'),'exact full optional candidate and both reviewed independent parents');
 return{modules,proof:d};
}
