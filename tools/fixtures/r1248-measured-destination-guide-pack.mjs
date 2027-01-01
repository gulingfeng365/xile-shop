// Actual R1248 signed destination guidance; pure source packing, no game or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const r1248GuidePin=Object.freeze({module:'world63-map296-entry.mjs',
 parent:'a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8',candidate:'2b07f185b744c73f839399956c56026ab751514c02896a8585efd1c1ecdd90aa',bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 specs:[
  {
    "path": "/city2d-rebuild-guide.js",
    "parent": "5ecc5e0dbf022097855670af3958593c41a6b06aff9a5906c3396a6af010f870",
    "candidate": "e6034cdef3e99d09536995f9cdb33d892566bc37425910769f7dc41566075f43",
    "gzipParent": "10a59eebea7f611151d7c02660ccbbd38a53137d2b341c65abde970fd4946850",
    "gzipCandidate": "11273d8097097f9e5db8a1386d728b1d286f665dedcc5a7cf3b9511f91ebb818"
  },
  {
    "path": "/city2d-rebuild-game.js",
    "parent": "7e92fb8316f42f98481f05f3c85a5b4fc1c0ce2f19ebaec9e8aca04eb6b00ffc",
    "candidate": "30803e5b2f6bb759a534b1461fe5e228d1e8fe8d81da40abe5df4ffd7193daaa",
    "gzipParent": "0fb73797ada2cff7196b6e1a7da838a9ca7c32170e041685ae573933fb62655e",
    "gzipCandidate": "ac8ff6278d574f15658fa9907b636c0ae736c3fecde61e1f24b3cb89683f28bf"
  },
  {
    "path": "/city2d.js",
    "parent": "8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1",
    "candidate": "b14d073b5d7a9e4b6a97b9814b60dccd773c836edfbdd61cb2c175477a5f25e2",
    "gzipParent": "dabcd2135a588ce4bb1536440ddeb26cbe606de421b7be23aa75169024e5b61a",
    "gzipCandidate": "56d7b1923c950fd255e49a308578db1197a0b50b44ce83a01324491390483303"
  }
]});
const changes={"/city2d-rebuild-guide.js":[{"a":"let target=null,plannedGate=null,ride=null,journey=[],computing=false,serial=0;","b":"let target=null,plannedGate=null,ride=null,journey=[],computing=false,serial=0,lastRouteFailure=null;","n":1},{"a":"    if(computing||!current()||!ui.available(mode)||session.locked()||session.scene()!=='street')return false;\n    const job=++serial;","b":"    lastRouteFailure=null;\n    if(computing||!current()||!ui.available(mode)||session.locked()||session.scene()!=='street')return false;\n    const job=++serial;","n":1},{"a":"      if(!direct&&!leg)return false;","b":"      if(!direct&&!leg){\n        // The authoritative destination may be resolved outside the\n        // resident ground graph. No complete trip is implied by its door.\n        const crossArea=!world.districtIds().includes(plan.to.district);\n        const title=publicTitle(plan.to),address=plan.to.place?.fullAddress;\n        const message='已核实目的入口：'+(address?address+' · ':'')+title+'。'+\n          (crossArea?'当前街区的正式路线未覆盖该目的地，尚未核实完整跨区/跨城行程。':'本次未核实从当前位置到该门址的完整行程。')+\n          (mode==='autoPublicTrip'?'请自行从游戏原“公交、电车与铁路”入口查询正式站点及车次；高铁、普铁每程需本人进站检票，未订票或乘车。':'可改选公共交通优先或方向指引。');\n        lastRouteFailure={requested:id,message};\n        ui.tell(message);return false;\n      }","n":1},{"a":"        ui.follow(leg);","b":"        ui.follow(leg.transfer?{...leg,message:'前往 '+publicTitle(plan.to)+' · 本段 '+leg.message}:leg);","n":1},{"a":"    goal,preferred:()=>goal()?plannedGate:null});","b":"    goal,routeFailure:id=>lastRouteFailure?.requested===id?lastRouteFailure:null,preferred:()=>goal()?plannedGate:null});","n":1}],"/city2d-rebuild-game.js":[{"a":"    navigate:async(...args)=>{const ok=await guide.begin(...args);gateKey='';return ok},","b":"    navigate:async(...args)=>{const ok=await guide.begin(...args);gateKey='';return ok},\n    navigationFailure:id=>guide?.routeFailure(id)??null,","n":1},{"a":"city2d-rebuild-guide.js?v=w63owner3-nation296","b":"city2d-rebuild-guide.js?v=w63owner3-nation296-shop-guide-e6034cdef3e9","n":1}],"/city2d.js":[{"a":"   const navigate=()=>rebuilt.navigate(entry.measured,mode,current).then(ok=>{\n    if(!ok&&current())count.textContent='未找到可以走通的行程。可改选方向指引，或先前往附近公交站。';\n   });","b":"   const navigate=()=>rebuilt.navigate(entry.measured,mode,current).then(ok=>{\n    if(ok||!current())return;\n    const failure=rebuilt.navigationFailure?.(entry.measured);\n    count.textContent=failure?.message??'未找到可以走通的行程。可改选方向指引，或先前往附近公交站。';\n   });","n":1},{"a":"park-confirmed-read-7e92fb8316f4","b":"park-confirmed-read-7e92fb8316f4-shop-guide-30803e5b2f6b","n":2}]};
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(ok,msg)=>{if(!ok)throw Error('R1248 destination guidance: '+msg)};
function bundle(owner){
 const a=owner.indexOf('"bundle":')+9,b=owner.indexOf(',"bundleDigest":',a);
 must(a>=9&&b>a&&owner.split('"bundle":').length===2,'signed bundle');
 const raw=owner.slice(a,b),value=JSON.parse(raw);
 must(sha(JSON.stringify(value)+'\n')===r1248GuidePin.bundleDigest&&owner.match(/"bundleDigest":"([a-f0-9]{64})"/)?.[1]===r1248GuidePin.bundleDigest,'bundle digest');
 return raw;
}
function slot(owner,spec,current=false){
 const key='"'+spec.path+'":"',i=owner.indexOf(key),start=i+key.length,end=owner.indexOf('"',start);
 must(i>owner.indexOf('"patched":{')&&owner.split(key).length===2&&end>start,'exact patched slot '+spec.path);
 const packed=owner.slice(start,end),gzip=Buffer.from(packed,'base64'),bytes=gunzipSync(gzip,{maxOutputLength:2*1024*1024}),source=bytes.toString('utf8');
 must(gzip.toString('base64')===packed&&Buffer.from(source).equals(bytes)&&sha(gzip)===(current?spec.gzipCandidate:spec.gzipParent)&&sha(bytes)===(current?spec.candidate:spec.parent),'exact source/gzip '+spec.path);
 return {start,end,packed,source};
}
export function composeR1248GuideSource(path,source){
 const spec=r1248GuidePin.specs.find(s=>s.path===path);
 must(spec&&sha(source)===spec.parent,'source anchor '+path);
 let candidate=source;
 for(const {a,b,n} of changes[path]){
  must(candidate.split(a).length===n+1,'exact source interval '+path);
  candidate=candidate.split(a).join(b);
 }
 must(sha(candidate)===spec.candidate,'candidate source '+path);
 let back=candidate;
 for(const {a,b,n} of changes[path].slice().reverse()){
  must(back.split(b).length===n+1,'exact inverse interval '+path);
  back=back.split(b).join(a);
 }
 must(back===source,'inverse source '+path);
 return candidate;
}
export function composeR1248GuidePack(owner){
 must(typeof owner==='string'&&sha(owner)===r1248GuidePin.parent,'exact current owner');
 const signed=bundle(owner),slots=[];let candidate=owner;
 for(const spec of r1248GuidePin.specs){
  const old=slot(candidate,spec),result=composeR1248GuideSource(spec.path,old.source);
  const packed=gzipSync(Buffer.from(result),{level:6}).toString('base64');
  candidate=candidate.slice(0,old.start)+packed+candidate.slice(old.end);
  must(slot(candidate,spec,true).source===result,'decoded candidate');
  slots.push({spec,before:old.packed,after:packed});
 }
 must(sha(candidate)===r1248GuidePin.candidate&&bundle(candidate)===signed,'exact owner and signed bundle');
 const rollback=next=>{
  must(sha(next)===r1248GuidePin.candidate,'candidate modified');
  let restored=next;
  for(const p of slots.slice().reverse()){
   const q=slot(restored,p.spec,true);
   must(q.packed===p.after,'candidate slot modified');
   restored=restored.slice(0,q.start)+p.before+restored.slice(q.end);
  }
  must(restored===owner,'owner inverse');return restored;
 };
 must(rollback(candidate)===owner,'rollback');
 return {candidate,rollback,proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,
  parent:r1248GuidePin.parent,candidate:r1248GuidePin.candidate,slots:r1248GuidePin.specs,signedBundle:true,exactInverse:true})};
}
