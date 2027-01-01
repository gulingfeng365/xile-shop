// Actual R1248 combined #2390/#2394 source: exact parent and cache boundaries, no game or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const r1248GuideNativePin=Object.freeze({module:'world63-map296-entry.mjs',
 parent:'a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8',candidate:'8398ae7fff32727ad707b2ae4a11cd24f5c81b650179ba186389bd20316f95d6',bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 specs:[
  {
    "path": "/city2d-rebuild-guide.js",
    "parent": "5ecc5e0dbf022097855670af3958593c41a6b06aff9a5906c3396a6af010f870",
    "candidate": "e6034cdef3e99d09536995f9cdb33d892566bc37425910769f7dc41566075f43",
    "gzipParent": "10a59eebea7f611151d7c02660ccbbd38a53137d2b341c65abde970fd4946850",
    "gzipCandidate": "11273d8097097f9e5db8a1386d728b1d286f665dedcc5a7cf3b9511f91ebb818"
  },
  {
    "path": "/city2d-rebuild-link-game.js",
    "parent": "3bd14be1694ba678123f565690ee26e768499306743f1c13d3e442feb947c031",
    "candidate": "84ede4e62698bbfaa4a833f498774c1b0575a666cc79734ded0d202f33668c14",
    "gzipParent": "10fadc36ce7b35fadf19bd62144d02b39e3d70b3b05d21c4efa9f7ee50c805f2",
    "gzipCandidate": "e1d462aaea5d001fe5ec459cd7d3e86c9febf50677d3031ddf34d2a311f6ee94"
  },
  {
    "path": "/city2d-rebuild-game.js",
    "parent": "7e92fb8316f42f98481f05f3c85a5b4fc1c0ce2f19ebaec9e8aca04eb6b00ffc",
    "candidate": "815b0caa93e4b1aaebd3208fd3b4f27babc13314a6b19ec7d5cd1d9a4bc7dc53",
    "gzipParent": "0fb73797ada2cff7196b6e1a7da838a9ca7c32170e041685ae573933fb62655e",
    "gzipCandidate": "84baf2517f8e1ad7b400fb65e643151643a9ddd7fd5c4fea922e444a8f150049"
  },
  {
    "path": "/city2d.js",
    "parent": "8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1",
    "candidate": "b8c5fb5d5cea2c3a2ad4ec55bee12d18ac0adbeea30f018b8f7516e93ca74ac8",
    "gzipParent": "dabcd2135a588ce4bb1536440ddeb26cbe606de421b7be23aa75169024e5b61a",
    "gzipCandidate": "3f72d777e548642cd062550659e11cb6e05deb760151a1f2d302b8aae7643be6"
  }
]});
const changes={"/city2d-rebuild-guide.js":[{"a":"let target=null,plannedGate=null,ride=null,journey=[],computing=false,serial=0;","b":"let target=null,plannedGate=null,ride=null,journey=[],computing=false,serial=0,lastRouteFailure=null;","n":1},{"a":"    if(computing||!current()||!ui.available(mode)||session.locked()||session.scene()!=='street')return false;\n    const job=++serial;","b":"    lastRouteFailure=null;\n    if(computing||!current()||!ui.available(mode)||session.locked()||session.scene()!=='street')return false;\n    const job=++serial;","n":1},{"a":"      if(!direct&&!leg)return false;","b":"      if(!direct&&!leg){\n        // The authoritative destination may be resolved outside the\n        // resident ground graph. No complete trip is implied by its door.\n        const crossArea=!world.districtIds().includes(plan.to.district);\n        const title=publicTitle(plan.to),address=plan.to.place?.fullAddress;\n        const message='已核实目的入口：'+(address?address+' · ':'')+title+'。'+\n          (crossArea?'当前街区的正式路线未覆盖该目的地，尚未核实完整跨区/跨城行程。':'本次未核实从当前位置到该门址的完整行程。')+\n          (mode==='autoPublicTrip'?'请自行从游戏原“公交、电车与铁路”入口查询正式站点及车次；高铁、普铁每程需本人进站检票，未订票或乘车。':'可改选公共交通优先或方向指引。');\n        lastRouteFailure={requested:id,message};\n        ui.tell(message);return false;\n      }","n":1},{"a":"        ui.follow(leg);","b":"        ui.follow(leg.transfer?{...leg,message:'前往 '+publicTitle(plan.to)+' · 本段 '+leg.message}:leg);","n":1},{"a":"    goal,preferred:()=>goal()?plannedGate:null});","b":"    goal,routeFailure:id=>lastRouteFailure?.requested===id?lastRouteFailure:null,preferred:()=>goal()?plannedGate:null});","n":1}],"/city2d-rebuild-link-game.js":[{"a":"let hint=null,nextStation=null,settledSeq=-1,retryAfter=0,failures=0,nativeArrival=null,pendingApproach=null;","b":"let hint=null,nextStation=null,settledSeq=-1,retryAfter=0,failures=0,nativeArrival=null,pendingApproach=null,nativePending=null,nativeInvocation=null;","n":1},{"a":"page=null;nativeArrival=null;menuKey='';transfers=[];","b":"page=null;nativeArrival=null;invalidateNative();menuKey='';transfers=[];","n":1},{"a":"const modes=selectors.filter(q=>q[0]!=='ferry'||survey?.stations.some(s=>s.kind==='ferry'));","b":"const modes=selectors.filter(q=>q[0]!=='ferry'||filter==='ferry'||survey?.stations.some(s=>s.kind==='ferry'));","n":1},{"a":"filter=modes[i][0];choice=null;note(['bus','rural'].includes(filter)?survey?.busNotice:'');list();","b":"invalidateNative();filter=modes[i][0];choice=null;note(['bus','rural'].includes(filter)?survey?.busNotice:'');list();","n":1},{"a":"rows.length?rows.indexOf(choice):0,i=>{nativeArrival=null;choice=rows[i];note('')});","b":"rows.length?rows.indexOf(choice):0,i=>{nativeArrival=null;invalidateNative();choice=rows[i];note('')});","n":1},{"a":"button('inspect','查看路线',inspect,!choice||disabled,true);","b":"button('inspect','查看路线',()=>{invalidateNative();return inspect()},!choice||disabled,true);","n":1},{"a":"if((!survey||survey.busNotice)&&!busy)button('retry','刷新',()=>open());","b":"if(!nativePending&&(!survey||survey.busNotice)&&!busy)button('retry','刷新',()=>open(undefined,filter));","n":1},{"a":"async function open(preferred){","b":"async function open(preferred,requestedMode,invocation){\n    if(invocation){if(!nativeCurrent(invocation))return false}else invalidateNative();","n":1},{"a":"page='list';survey=null;choice=null;nearMetro=null;filter='all';menuKey='';","b":"if(invocation&&!nativeCurrent(invocation))return false;\n    nativePending=null;page='list';survey=null;choice=null;nearMetro=null;\n    filter=selectors.some(q=>q[0]===requestedMode)?requestedMode:'all';menuKey='';","n":1},{"a":"if(!survey.stations.length)filter='rail';","b":"if(!survey.stations.length&&filter==='all')filter='rail';","n":1},{"a":"    cancelApproach();nextStation=null;nativeArrival=null;\n    if(!await open())return false;\n    if(journey||held||!survey||page!=='list')return true;","b":"    received();\n    if(journey||held||pendingApproach||nextStation||busy)return false;\n    const scope=session.scope,pin=session.pin?.manifestDigest,point=context.point();\n    if(!sameIdentity({scope,pin})||!isLinkPoint(point))return false;\n    const prior=retryState?.invocation;\n    if(retryState&&!nativeCurrent(prior))return false;\n    const invocation={scope,pin,point:prior?[...prior.point]:[...point]};\n    nativeInvocation=invocation;nativePending=null;\n    cancelApproach();nextStation=null;nativeArrival=null;\n    const opened=await open(undefined,intent.mode,invocation);\n    if(journey||held||!page||!nativeCurrent(invocation))return false;\n    if(!opened||!survey||page!=='list'){\n      if(page==='list'){rememberNative(intent,complete,destination,invocation,'正式站点数据暂未取得。',retryState);return false}\n      return false;\n    }","n":1},{"a":"    if(possible.length!==1){note('原站点暂时无法唯一核对，请从当前正式站点中选择。');return true}","b":"    if(possible.length!==1){rememberNative(intent,complete,destination,invocation,'本站原站点暂未获得唯一正式核对。',retryState);return false}","n":1},{"a":"    if(!station||station.siteId!==choice?.siteId||page!=='station')return true;","b":"    if(journey||held||!page||!nativeCurrent(invocation))return false;\n    if(!station||station.siteId!==choice?.siteId||page!=='station'){\n      if(page==='list')rememberNative(intent,complete,destination,invocation,'本站正式站位资料暂未核实。',retryState);\n      return false;\n    }","n":1},{"a":"      list();note('该车次尚未关联正式线路，请从当前车次中重新选择。');return true","b":"      list();rememberNative(intent,complete,destination,invocation,'原班次尚未关联正式线路。',retryState);return false","n":1},{"a":"    return true;\n  }\n  async function oldWalk(){","b":"    return page==='plan'&&!!plan;\n  }\n  function invalidateNative(){nativeInvocation=null;nativePending=null}\n  function nativeCurrent(q){\n    return !!q&&nativeInvocation===q&&!stopped&&!hidden&&sameIdentity(q)&&\n      session.scene()==='street'&&samePoint(q.point,context.point());\n  }\n  function rememberNative(intent,complete,destination,invocation,reason,retryState){\n    if(page!=='list'||busy||journey||held||!nativeCurrent(invocation))return;\n    // Keep the original invocation's point, never a point returned after\n    // an asynchronous lookup. No new authority or position mutation.\n    const attempts=retryState?.attempts??0,delays=[3000,7000,15000];\n    const nextAt=attempts<delays.length?now()+delays[attempts]:Infinity;\n    nativePending={intent:{...intent},complete,destination,invocation,attempts,nextAt};\n    note(reason+' 原请求：'+intent.from+' → '+intent.to+'。仍在当前街面，尚未开启正式候车、乘车或扣费。'+\n      (attempts<delays.length?'正在有限次数自动查询本站资料；可随时关闭并正常行走。':'现有正式站表仍未核实，待服务接入。可关闭并正常行走。')+\n      (survey?.busNotice?' '+survey.busNotice:''));\n    controlsForPage(true);\n  }\n  async function retryNative(){\n    const q=nativePending;\n    if(!q||q.attempts>=3||now()<q.nextAt||busy||journey||held||page!=='list'||!usable()||\n       doc.activeElement?.tagName==='SELECT'&&controls.contains(doc.activeElement))return;\n    if(!nativeCurrent(q.invocation)){\n      invalidateNative();note('原请求位置或角色已变化，请在当前站点重新选择。');controlsForPage(true);return\n    }\n    q.attempts++;q.nextAt=q.attempts<3?now()+[3000,7000,15000][q.attempts]:Infinity;\n    await openNative(q.intent,q.complete,q.destination,{attempts:q.attempts,invocation:q.invocation});\n    if(nativePending===q&&nativeCurrent(q.invocation)&&q.attempts>=3)note('原请求：'+q.intent.from+' → '+q.intent.to+'。正式站表仍未核实，待服务接入；尚未正式候车。可关闭并正常行走。');\n  }\n  async function oldWalk(){","n":1},{"a":"button('interchange','换乘地铁',interchange,disabled);","b":"button('interchange','换乘地铁',()=>{invalidateNative();return interchange()},disabled);","n":1},{"a":"button('continueRail','续至'+survey.nextRail.to,nextRail,disabled,true);","b":"button('continueRail','续至'+survey.nextRail.to,()=>{invalidateNative();return nextRail()},disabled,true);","n":1},{"a":"button('oldWalk','查看旧公交步行方案',oldWalk,disabled);","b":"button('oldWalk','查看旧公交步行方案',()=>{invalidateNative();return oldWalk()},disabled);","n":1},{"a":"if(r.pose&&r.model){\n      // An unrelated visit","b":"if(r.pose&&r.model){\n      invalidateNative();\n      // An unrelated visit","n":1},{"a":"async function openNative(intent,complete,destination){","b":"async function openNative(intent,complete,destination,retryState){","n":1},{"a":"if(!journey){controlsForPage();return}","b":"if(!journey){controlsForPage();if(nativePending)void retryNative();return}","n":1},{"a":"    option=matches[0];await planTrip();\n    if(page==='plan'&&plan&&typeof complete==='function')nativeArrival=","b":"    option=matches[0];await planTrip(invocation);\n    if(journey||held||!page||!nativeCurrent(invocation))return false;\n    if(page==='station'&&!plan){list();rememberNative(intent,complete,destination,invocation,'原班次或票务暂未核实。',retryState);return false}\n    if(page==='plan'&&plan&&typeof complete==='function')nativeArrival=","n":1},{"a":"    const r=await send({id:'nearby'});\n    if(!r||!page||journey)return false;","b":"    const r=await send({id:'nearby'});\n    if(!r||!page||journey||(invocation&&!nativeCurrent(invocation)))return false;","n":1},{"a":"    choice=possible[0];await inspect();","b":"    choice=possible[0];await inspect(invocation);","n":1},{"a":"    serial++;busy=null;cancelApproach();nextStation=null;\n    closeView();","b":"    invalidateNative();serial++;busy=null;cancelApproach();nextStation=null;\n    closeView();","n":1},{"a":"async function inspect(){\n    if(!choice)return;\n    const r=await send({id:'inspect',siteId:choice.siteId});\n    if(!r?.station||!page||journey)return;","b":"async function inspect(invocation){\n    if(!choice||(invocation&&!nativeCurrent(invocation)))return;\n    const r=await send({id:'inspect',siteId:choice.siteId});\n    if(!r?.station||!page||journey||(invocation&&!nativeCurrent(invocation)))return;","n":1},{"a":"async function planTrip(){\n    if(!station||!option)return;\n    const r=await send({id:'plan',...stationFields(station,option)});\n    if(!r?.plan||!page||journey)return;","b":"async function planTrip(invocation){\n    if(!station||!option||(invocation&&!nativeCurrent(invocation)))return;\n    const r=await send({id:'plan',...stationFields(station,option)});\n    if(!r?.plan||!page||journey||(invocation&&!nativeCurrent(invocation)))return;","n":1},{"a":"if(!stopped&&key===serial&&page==='plan')path=p;","b":"if(!stopped&&key===serial&&page==='plan'&&(!invocation||nativeCurrent(invocation)))path=p;","n":1},{"a":"if(!stopped&&key===serial)note('暂时无法核对步行与换乘路线。');","b":"if(!stopped&&key===serial&&(!invocation||nativeCurrent(invocation)))note('暂时无法核对步行与换乘路线。');","n":1},{"a":"button('back','换站',list,!!busy);","b":"button('back','换站',()=>{invalidateNative();return list()},!!busy);","n":1},{"a":"i=>{nativeArrival=null;option=station.options[i];note('')});","b":"i=>{nativeArrival=null;invalidateNative();option=station.options[i];note('')});","n":1},{"a":"button('dismissRail','结束计划',dismissRail,disabled);","b":"button('dismissRail','结束计划',()=>{invalidateNative();return dismissRail()},disabled);","n":1},{"a":"hidden=true;cancelApproach();disarm('已撤销本班上车确认。');","b":"hidden=true;invalidateNative();cancelApproach();disarm('已撤销本班上车确认。');","n":1},{"a":"    }\n    controlsForPage(true);\n  }\n  async function startWalk(item){","b":"    }\n    if(invocation&&!nativeCurrent(invocation))return;\n    controlsForPage(true);\n  }\n  async function startWalk(item){","n":1}],"/city2d-rebuild-game.js":[{"a":"    navigate:async(...args)=>{const ok=await guide.begin(...args);gateKey='';return ok},","b":"    navigate:async(...args)=>{const ok=await guide.begin(...args);gateKey='';return ok},\n    navigationFailure:id=>guide?.routeFailure(id)??null,","n":1},{"a":"city2d-rebuild-guide.js?v=w63owner3-nation296","b":"city2d-rebuild-guide.js?v=w63owner3-nation296-shop-guide-e6034cdef3e9","n":1},{"a":"city2d-rebuild-link-game.js?v=w63owner3-nation296-link-wait-owner-recovery-v1-projected-ack-owner-v1","b":"city2d-rebuild-link-game.js?v=w63owner3-nation296-link-wait-owner-recovery-v1-projected-ack-owner-v1-native-mode-84ede4e62698","n":1}],"/city2d.js":[{"a":"   const navigate=()=>rebuilt.navigate(entry.measured,mode,current).then(ok=>{\n    if(!ok&&current())count.textContent='未找到可以走通的行程。可改选方向指引，或先前往附近公交站。';\n   });","b":"   const navigate=()=>rebuilt.navigate(entry.measured,mode,current).then(ok=>{\n    if(ok||!current())return;\n    const failure=rebuilt.navigationFailure?.(entry.measured);\n    count.textContent=failure?.message??'未找到可以走通的行程。可改选方向指引，或先前往附近公交站。';\n   });","n":1},{"a":"tell('已到 '+autoTrip.leg.from+'，正在候车。');","b":"tell('已到 '+autoTrip.leg.from+(rebuilt?'，正在核实本站正式班次。':'，正在候车。'));","n":1},{"a":"park-confirmed-read-7e92fb8316f4","b":"park-confirmed-read-7e92fb8316f4-shop-guide-native-mode-815b0caa93e4","n":2}]};
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(ok,msg)=>{if(!ok)throw Error('R1248 combined guide/native mode: '+msg)};
function bundle(owner){
 const a=owner.indexOf('"bundle":')+9,b=owner.indexOf(',"bundleDigest":',a);
 must(a>=9&&b>a&&owner.split('"bundle":').length===2,'signed bundle');
 const raw=owner.slice(a,b),value=JSON.parse(raw);
 must(sha(JSON.stringify(value)+'\n')===r1248GuideNativePin.bundleDigest&&owner.match(/"bundleDigest":"([a-f0-9]{64})"/)?.[1]===r1248GuideNativePin.bundleDigest,'bundle digest');
 return raw;
}
function slot(owner,spec,current=false){
 const key='"'+spec.path+'":"',i=owner.indexOf(key),start=i+key.length,end=owner.indexOf('"',start);
 must(i>owner.indexOf('"patched":{')&&owner.split(key).length===2&&end>start,'exact patched slot '+spec.path);
 const packed=owner.slice(start,end),gzip=Buffer.from(packed,'base64'),bytes=gunzipSync(gzip,{maxOutputLength:2*1024*1024}),source=bytes.toString('utf8');
 must(gzip.toString('base64')===packed&&Buffer.from(source).equals(bytes)&&sha(gzip)===(current?spec.gzipCandidate:spec.gzipParent)&&sha(bytes)===(current?spec.candidate:spec.parent),'exact source/gzip '+spec.path);
 return {start,end,packed,source};
}
export function composeR1248GuideNativeSource(path,source){
 const spec=r1248GuideNativePin.specs.find(s=>s.path===path);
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
export function composeR1248GuideNativePack(owner){
 must(typeof owner==='string'&&sha(owner)===r1248GuideNativePin.parent,'exact current owner');
 const signed=bundle(owner),slots=[];let candidate=owner;
 for(const spec of r1248GuideNativePin.specs){
  const old=slot(candidate,spec),result=composeR1248GuideNativeSource(spec.path,old.source);
  const packed=gzipSync(Buffer.from(result),{level:6}).toString('base64');
  candidate=candidate.slice(0,old.start)+packed+candidate.slice(old.end);
  must(slot(candidate,spec,true).source===result,'decoded candidate');
  slots.push({spec,before:old.packed,after:packed});
 }
 must(sha(candidate)===r1248GuideNativePin.candidate&&bundle(candidate)===signed,'exact owner and signed bundle');
 const rollback=next=>{
  must(sha(next)===r1248GuideNativePin.candidate,'candidate modified');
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
  parent:r1248GuideNativePin.parent,candidate:r1248GuideNativePin.candidate,slots:r1248GuideNativePin.specs,signedBundle:true,exactInverse:true})};
}
