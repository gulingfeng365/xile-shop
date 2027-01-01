// Actual R1248 native surface intent: exact mode, honest station status and bounded read retries; no game or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const r1248NativeModePin=Object.freeze({module:'world63-map296-entry.mjs',
 parent:'a01a5b32c30aea9a2509a3acb1c1b7eeb10bc47be8cadc7a9717aff0c585c5a8',candidate:'aadeb99e1b25f6fe71ccc8801a9de7131b57e16380eddf151e909fec498b2c8b',bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 specs:[
  {
    "path": "/city2d-rebuild-link-game.js",
    "parent": "3bd14be1694ba678123f565690ee26e768499306743f1c13d3e442feb947c031",
    "candidate": "b25f2e598aef9aa0685ef1f6d92334b7c68c94c167290d30b89617f935aaa95f",
    "gzipParent": "10fadc36ce7b35fadf19bd62144d02b39e3d70b3b05d21c4efa9f7ee50c805f2",
    "gzipCandidate": "1eb6dffb8b02cd886f1ff6c826667f91e9c497f549c1448b0cce9ac7eaa6d638"
  },
  {
    "path": "/city2d-rebuild-game.js",
    "parent": "7e92fb8316f42f98481f05f3c85a5b4fc1c0ce2f19ebaec9e8aca04eb6b00ffc",
    "candidate": "3812f4c8b21fbe90edc46f78a78417995309454eb1043524b4f0610aa67f8134",
    "gzipParent": "0fb73797ada2cff7196b6e1a7da838a9ca7c32170e041685ae573933fb62655e",
    "gzipCandidate": "9c83ec1ecb066296043cc9ac37aeb125adc13b58047d3d184a2c225d3b9df38b"
  },
  {
    "path": "/city2d.js",
    "parent": "8b3b0c0ab593722e506943277d3e2d48d0f3bf646e7ea214e17fb98a152989f1",
    "candidate": "2cf7f3c3012ba1caedf83f74871959498a61601a71d9be14ffc50135c5c0e290",
    "gzipParent": "dabcd2135a588ce4bb1536440ddeb26cbe606de421b7be23aa75169024e5b61a",
    "gzipCandidate": "7c99d55a614677a4817b479e1b6de7194035633448956572db517e5a7ce4fd3b"
  }
]});
const changes={"/city2d-rebuild-link-game.js":[{"a":"let hint=null,nextStation=null,settledSeq=-1,retryAfter=0,failures=0,nativeArrival=null,pendingApproach=null;","b":"let hint=null,nextStation=null,settledSeq=-1,retryAfter=0,failures=0,nativeArrival=null,pendingApproach=null,nativePending=null;","n":1},{"a":"page=null;nativeArrival=null;menuKey='';transfers=[];","b":"page=null;nativeArrival=null;nativePending=null;menuKey='';transfers=[];","n":1},{"a":"const modes=selectors.filter(q=>q[0]!=='ferry'||survey?.stations.some(s=>s.kind==='ferry'));","b":"const modes=selectors.filter(q=>q[0]!=='ferry'||filter==='ferry'||survey?.stations.some(s=>s.kind==='ferry'));","n":1},{"a":"filter=modes[i][0];choice=null;note(['bus','rural'].includes(filter)?survey?.busNotice:'');list();","b":"nativePending=null;filter=modes[i][0];choice=null;note(['bus','rural'].includes(filter)?survey?.busNotice:'');list();","n":1},{"a":"rows.length?rows.indexOf(choice):0,i=>{nativeArrival=null;choice=rows[i];note('')});","b":"rows.length?rows.indexOf(choice):0,i=>{nativeArrival=null;nativePending=null;choice=rows[i];note('')});","n":1},{"a":"button('inspect','查看路线',inspect,!choice||disabled,true);","b":"button('inspect','查看路线',()=>{nativePending=null;return inspect()},!choice||disabled,true);","n":1},{"a":"if((!survey||survey.busNotice)&&!busy)button('retry','刷新',()=>open());","b":"if(!nativePending&&(!survey||survey.busNotice)&&!busy)button('retry','刷新',()=>open(undefined,filter));","n":1},{"a":"async function open(preferred){","b":"async function open(preferred,requestedMode){","n":1},{"a":"page='list';survey=null;choice=null;nearMetro=null;filter='all';menuKey='';","b":"nativePending=null;page='list';survey=null;choice=null;nearMetro=null;\n    filter=selectors.some(q=>q[0]===requestedMode)?requestedMode:'all';menuKey='';","n":1},{"a":"if(!survey.stations.length)filter='rail';","b":"if(!survey.stations.length&&filter==='all')filter='rail';","n":1},{"a":"    cancelApproach();nextStation=null;nativeArrival=null;\n    if(!await open())return false;\n    if(journey||held||!survey||page!=='list')return true;","b":"    received();\n    if(journey||held||pendingApproach||nextStation||busy)return false;\n    const scope=session.scope,pin=session.pin?.manifestDigest;\n    if(!sameIdentity({scope,pin}))return false;\n    cancelApproach();nextStation=null;nativeArrival=null;\n    const opened=await open(undefined,intent.mode);\n    if(journey||held||!page||!sameIdentity({scope,pin}))return false;\n    if(!opened||!survey||page!=='list'){\n      if(page==='list'){rememberNative(intent,complete,destination,scope,pin,'正式站点数据暂未取得。',retryState);return false}\n      return false;\n    }","n":1},{"a":"    if(possible.length!==1){note('原站点暂时无法唯一核对，请从当前正式站点中选择。');return true}","b":"    if(possible.length!==1){rememberNative(intent,complete,destination,scope,pin,'本站原站点暂未获得唯一正式核对。',retryState);return false}","n":1},{"a":"    if(!station||station.siteId!==choice?.siteId||page!=='station')return true;","b":"    if(journey||held||!page||!sameIdentity({scope,pin}))return false;\n    if(!station||station.siteId!==choice?.siteId||page!=='station'){\n      if(page==='list')rememberNative(intent,complete,destination,scope,pin,'本站正式站位资料暂未核实。',retryState);\n      return false;\n    }","n":1},{"a":"      list();note('该车次尚未关联正式线路，请从当前车次中重新选择。');return true","b":"      list();rememberNative(intent,complete,destination,scope,pin,'原班次尚未关联正式线路。',retryState);return false","n":1},{"a":"    return true;\n  }\n  async function oldWalk(){","b":"    return page==='plan'&&!!plan;\n  }\n  function rememberNative(intent,complete,destination,scope,pin,reason,retryState){\n    if(page!=='list'||busy||journey||held||!sameIdentity({scope,pin}))return;\n    const point=context.point();\n    if(!isLinkPoint(point))return;\n    // Retry only this exact original station/route query, not travel or\n    // position writes. The bounded attempts never change the fare owner.\n    const attempts=retryState?.attempts??0,delays=[3000,7000,15000];\n    const nextAt=attempts<delays.length?now()+delays[attempts]:Infinity;\n    nativePending={intent:{...intent},complete,destination,scope,pin,point:[...point],attempts,nextAt};\n    note(reason+' 原请求：'+intent.from+' → '+intent.to+'。仍在当前街面，尚未开启正式候车、乘车或扣费。'+\n      (attempts<delays.length?'正在有限次数自动查询本站资料；可随时关闭并正常行走。':'现有正式站表仍未核实，待服务接入。可关闭并正常行走。')+\n      (survey?.busNotice?' '+survey.busNotice:''));\n    controlsForPage(true);\n  }\n  async function retryNative(){\n    const q=nativePending;\n    if(!q||q.attempts>=3||now()<q.nextAt||busy||journey||held||page!=='list'||!usable()||\n       doc.activeElement?.tagName==='SELECT'&&controls.contains(doc.activeElement))return;\n    if(!sameIdentity(q)||session.scene()!=='street'||!samePoint(q.point,context.point())){\n      nativePending=null;note('原请求位置或角色已变化，请在当前站点重新选择。');controlsForPage(true);return\n    }\n    q.attempts++;q.nextAt=q.attempts<3?now()+[3000,7000,15000][q.attempts]:Infinity;\n    // Only repeat public nearby/inspection/plan reads. Even a newly\n    // verified route still needs the original explicit passenger actions.\n    await openNative(q.intent,q.complete,q.destination,{attempts:q.attempts});\n    if(nativePending===q&&q.attempts>=3)note('原请求：'+q.intent.from+' → '+q.intent.to+'。正式站表仍未核实，待服务接入；尚未正式候车。可关闭并正常行走。');\n  }\n  async function oldWalk(){","n":1},{"a":"button('interchange','换乘地铁',interchange,disabled);","b":"button('interchange','换乘地铁',()=>{nativePending=null;return interchange()},disabled);","n":1},{"a":"button('continueRail','续至'+survey.nextRail.to,nextRail,disabled,true);","b":"button('continueRail','续至'+survey.nextRail.to,()=>{nativePending=null;return nextRail()},disabled,true);","n":1},{"a":"button('oldWalk','查看旧公交步行方案',oldWalk,disabled);","b":"button('oldWalk','查看旧公交步行方案',()=>{nativePending=null;return oldWalk()},disabled);","n":1},{"a":"if(r.pose&&r.model){\n      // An unrelated visit","b":"if(r.pose&&r.model){\n      nativePending=null;\n      // An unrelated visit","n":1},{"a":"async function openNative(intent,complete,destination){","b":"async function openNative(intent,complete,destination,retryState){","n":1},{"a":"if(!journey){controlsForPage();return}","b":"if(!journey){controlsForPage();if(nativePending)void retryNative();return}","n":1},{"a":"    option=matches[0];await planTrip();\n    if(page==='plan'&&plan&&typeof complete==='function')nativeArrival=","b":"    option=matches[0];await planTrip();\n    if(journey||held||!page||!sameIdentity({scope,pin}))return false;\n    if(page==='station'&&!plan){list();rememberNative(intent,complete,destination,scope,pin,'原班次或票务暂未核实。',retryState);return false}\n    if(page==='plan'&&plan&&typeof complete==='function')nativeArrival=","n":1}],"/city2d-rebuild-game.js":[{"a":"city2d-rebuild-link-game.js?v=w63owner3-nation296-link-wait-owner-recovery-v1-projected-ack-owner-v1","b":"city2d-rebuild-link-game.js?v=w63owner3-nation296-link-wait-owner-recovery-v1-projected-ack-owner-v1-native-mode-b25f2e598aef","n":1}],"/city2d.js":[{"a":"tell('已到 '+autoTrip.leg.from+'，正在候车。');","b":"tell('已到 '+autoTrip.leg.from+(rebuilt?'，正在核实本站正式班次。':'，正在候车。'));","n":1},{"a":"park-confirmed-read-7e92fb8316f4","b":"park-confirmed-read-7e92fb8316f4-native-mode-3812f4c8b21f","n":2}]};
const sha=s=>createHash('sha256').update(s).digest('hex');
const must=(ok,msg)=>{if(!ok)throw Error('R1248 native surface mode: '+msg)};
function bundle(owner){
 const a=owner.indexOf('"bundle":')+9,b=owner.indexOf(',"bundleDigest":',a);
 must(a>=9&&b>a&&owner.split('"bundle":').length===2,'signed bundle');
 const raw=owner.slice(a,b),value=JSON.parse(raw);
 must(sha(JSON.stringify(value)+'\n')===r1248NativeModePin.bundleDigest&&owner.match(/"bundleDigest":"([a-f0-9]{64})"/)?.[1]===r1248NativeModePin.bundleDigest,'bundle digest');
 return raw;
}
function slot(owner,spec,current=false){
 const key='"'+spec.path+'":"',i=owner.indexOf(key),start=i+key.length,end=owner.indexOf('"',start);
 must(i>owner.indexOf('"patched":{')&&owner.split(key).length===2&&end>start,'exact patched slot '+spec.path);
 const packed=owner.slice(start,end),gzip=Buffer.from(packed,'base64'),bytes=gunzipSync(gzip,{maxOutputLength:2*1024*1024}),source=bytes.toString('utf8');
 must(gzip.toString('base64')===packed&&Buffer.from(source).equals(bytes)&&sha(gzip)===(current?spec.gzipCandidate:spec.gzipParent)&&sha(bytes)===(current?spec.candidate:spec.parent),'exact source/gzip '+spec.path);
 return {start,end,packed,source};
}
export function composeR1248NativeModeSource(path,source){
 const spec=r1248NativeModePin.specs.find(s=>s.path===path);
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
export function composeR1248NativeModePack(owner){
 must(typeof owner==='string'&&sha(owner)===r1248NativeModePin.parent,'exact current owner');
 const signed=bundle(owner),slots=[];let candidate=owner;
 for(const spec of r1248NativeModePin.specs){
  const old=slot(candidate,spec),result=composeR1248NativeModeSource(spec.path,old.source);
  const packed=gzipSync(Buffer.from(result),{level:6}).toString('base64');
  candidate=candidate.slice(0,old.start)+packed+candidate.slice(old.end);
  must(slot(candidate,spec,true).source===result,'decoded candidate');
  slots.push({spec,before:old.packed,after:packed});
 }
 must(sha(candidate)===r1248NativeModePin.candidate&&bundle(candidate)===signed,'exact owner and signed bundle');
 const rollback=next=>{
  must(sha(next)===r1248NativeModePin.candidate,'candidate modified');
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
  parent:r1248NativeModePin.parent,candidate:r1248NativeModePin.candidate,slots:r1248NativeModePin.specs,signedBundle:true,exactInverse:true})};
}
