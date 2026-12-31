// Read-only exact R643 overlay. This script never fetches, writes, or deploys.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {SourceTextModule} from 'node:vm';
const sha=x=>createHash('sha256').update(x).digest('hex');
const WORKER='96424faf2d4d07d325a649164d72b0e859d72bd628be1326174d32428dde256f',BEFORE='48a2d7af7de676724a7fbccc61c79afdb4b2c267d1aa8f01f572d9d074f5340e',AFTER='a9f53197b45d09a9c2f0e19b7eb66743bee20e1485f82cb906e9f2bda62dbb62';
const hooks=[
  {
    "before": "export function connect(travel,clear,syncMap,online,dispatchCar,cab,resumeOuting,localCity,follow,unitAt){",
    "after": "export function world63RecentOverviewCanWait(v){\n // This only reorders a not-yet-sent optional read. It never cancels an\n // active read or gives an action a new permission.\n return v.owner===true&&v.readOnly===false&&v.open===true&&v.visible===true&&\n  !v.rejected&&!v.busy&&!v.uncertain&&!v.wakePending&&!v.asleep&&v.clockReady===true&&\n  (v.tab===0||v.tab===6)&&v.snapshot===v.previous?.snapshot&&\n  v.previous?.scope===v.scope&&typeof v.scope==='string'&&/^[a-f0-9]{64}$/.test(v.scope)&&\n  Number.isSafeInteger(v.snapshot?.worldVersion)&&v.snapshot.worldVersion>0&&\n  Number.isSafeInteger(v.generation)&&v.generation>0&&v.generation===v.previous.generation&&\n  v.snapshot?.paused===false&&v.snapshot?.trafficClock?.paused===false&&\n  v.snapshot?.visualReturnScope===v.scope&&v.snapshot?.me&&typeof v.snapshot.me.cid==='string'&&\n  !!v.snapshot.me.cid.trim()&&v.snapshot.me.cid===v.previous.cid&&!v.snapshot.me.incident&&\n  !v.snapshot.me.deceased&&!v.snapshot.me.work&&!v.snapshot.me.assignment&&!v.snapshot.me.tram&&\n  !v.snapshot.me.caravan&&!v.snapshot.me.effort?.running&&\n  v.previous.city===v.city&&v.previous.crew===v.crew&&v.previous.scene===v.scene&&v.previous.traffic===v.traffic&&\n  Number.isFinite(v.now)&&Number.isFinite(v.previous.at)&&v.now>=v.previous.at&&v.now-v.previous.at<=750;\n}\nexport function createWorld63OverviewGrace({canWait,active,busy,refresh,schedule=setTimeout,cancel=clearTimeout}){\n let ticket=null;\n const clear=()=>{if(ticket)cancel(ticket.timer);ticket=null;};\n function flush(){\n  if(!ticket?.due)return;\n  if(!active()){clear();return;}\n  if(busy())return; // preserve original command/wake priority; next finally tries again\n  clear();refresh();\n }\n function request(){\n  if(!canWait()){clear();refresh();return false;}\n  if(ticket)return true; // don't extend the deadline on repeated opens\n  const q={due:false,timer:null};ticket=q;\n  q.timer=schedule(()=>{if(ticket===q){q.due=true;flush();}},250);\n  return true;\n }\n return Object.freeze({request,flush,clear});\n}\nexport function createWorld63VolunteerPending({current}){\n const rows=new Map();\n const paint=(row,stage)=>{\n  const c=row.control;\n  if(!c?.button?.isConnected||!c.note?.isConnected||!current(row.scope))return;\n  const text=stage==='queued'?'同步队列繁忙，尚未发起本次操作。请勿重复点击。':stage==='sent'?'请求已发起，正在等待游戏确认。':'';\n  c.note.textContent=text;c.note.hidden=!text;\n  c.button.disabled=!!text||c.disabled;\n  c.button.setAttribute('aria-busy',String(!!text));\n };\n function existing(key){\n  const row=rows.get(key);\n  if(row&&!current(row.scope)){rows.delete(key);return null;}\n  return row??null;\n }\n function attach(key,control){\n  const row=existing(key);\n  if(row){row.control=control;paint(row,row.stage);}\n }\n function begin(key,command,scope,control){\n  if(existing(key)||!current(scope))return null;\n  const row={key,command,scope,control,stage:'queued'};rows.set(key,row);paint(row,'queued');return row;\n }\n function sent(command){\n  for(const row of rows.values())if(row.command===command&&current(row.scope)){row.stage='sent';paint(row,row.stage);}\n }\n function finish(row){\n  if(!row||rows.get(row.key)!==row)return;\n  rows.delete(row.key);paint(row,'');\n }\n return Object.freeze({attach,begin,sent,finish});\n}\n\nexport function connect(travel,clear,syncMap,online,dispatchCar,cab,resumeOuting,localCity,follow,unitAt){"
  },
  {
    "before": " const commandQueue=[];",
    "after": " const commandQueue=[];\n let lastVerifiedOverview=null;"
  },
  {
    "before": " const trafficTime=()=>ambientRoadClock.phase(performance.now());",
    "after": " const overviewCrew=()=>city+','+(localCity?.()??city);\n const roleGeneration=result=>result?.me?.generation??result?.life?.generation;\n const overviewGrace=createWorld63OverviewGrace({\n  canWait:()=>world63RecentOverviewCanWait({owner:world63OwnerPlay,readOnly:world63ReadOnly,open:dialog.open,visible:!document.hidden,\n   rejected:sessionRejected,busy,uncertain:!!pending||visualReturnPending,wakePending:sceneWakePending,asleep:sceneAsleep,clockReady:sceneClock.ready(),\n   tab,snapshot:data,previous:lastVerifiedOverview,scope:visualReturnScope,generation:roleGeneration(data),city,crew:overviewCrew(),\n   scene:sceneWakeEpoch,traffic:trafficFocusEpoch,now:performance.now()}),\n  active:()=>dialog.open&&!document.hidden,busy:()=>busy,refresh:()=>void sync()});\n const volunteerScope=()=>({scope:visualReturnScope,cid:data?.me?.cid,generation:roleGeneration(data),scene:sceneWakeEpoch,traffic:trafficFocusEpoch});\n const volunteerCurrent=ticket=>world63OwnerPlay&&typeof ticket?.scope==='string'&&/^[a-f0-9]{64}$/.test(ticket.scope)&&\n  visualReturnScope===ticket.scope&&typeof ticket.cid==='string'&&!!ticket.cid&&data?.me?.cid===ticket.cid&&\n  Number.isSafeInteger(ticket.generation)&&roleGeneration(data)===ticket.generation&&sceneWakeEpoch===ticket.scene&&\n  trafficFocusEpoch===ticket.traffic&&dialog.open&&!document.hidden&&!sessionRejected;\n const volunteerPending=createWorld63VolunteerPending({current:volunteerCurrent});\n dialog.addEventListener('close',()=>overviewGrace.clear());\n const trafficTime=()=>ambientRoadClock.phase(performance.now());"
  },
  {
    "before": " const action=(root,label,type,args={},disabled=false)=>button(root,label,()=>sync({type,...args}),disabled||data.paused);",
    "after": " const action=(root,label,type,args={},disabled=false)=>{\n  if(!world63OwnerPlay||tab!==6||type!=='volunteer')return button(root,label,()=>sync({type,...args}),disabled||data.paused);\n  const key=args.project,control={disabled:disabled||data.paused};\n  control.button=button(root,label,()=>{\n   const command={type,...args},ticket=volunteerScope(),row=volunteerPending.begin(key,command,ticket,control);\n   if(!row){\n    // Unknown identity retains the existing server path; duplicate protected\n    // clicks already have their own disabled current control.\n    if(!control.button.disabled&&!volunteerCurrent(ticket))return sync(command);\n    return\n   }\n   return sync(command).finally(()=>volunteerPending.finish(row))\n  },control.disabled);\n  control.note=el(root,'small','');control.note.hidden=true;control.note.setAttribute('role','status');\n  volunteerPending.attach(key,control);\n  return control.button\n };"
  },
  {
    "before": "  if(busy)return;\n  let admissionReceived=",
    "after": "  if(busy)return;\n  if(!command)overviewGrace.clear();\n  let admissionReceived="
  },
  {
    "before": "   const url=towns.length>3?endpoint+'?crew='+city+','+(localCity?.()??city):endpoint;",
    "after": "   const readCity=city,readCrew=overviewCrew();\n   const url=towns.length>3?endpoint+'?crew='+city+','+(localCity?.()??city):endpoint;"
  },
  {
    "before": "   const res=await fetch(url,command?",
    "after": "   if(command)volunteerPending.sent(command);\n   const res=await fetch(url,command?"
  },
  {
    "before": "   data=result;syncMap(data.firms,data.projects,data.districts,data.weather,data.development);last=performance.now();",
    "after": "   data=result;syncMap(data.firms,data.projects,data.districts,data.weather,data.development);last=performance.now();\n   // Only the recently confirmed same-lifetime ordinary GET can suppress a\n   // duplicate opening read; POST/boot/role change can never create this proof.\n   lastVerifiedOverview=!command&&world63OwnerPlay&&result.me&&requestScope&&requestScope===visualReturnScope&&\n    requestScope===result.visualReturnScope&&requestEpoch===trafficFocusEpoch&&issuedSceneEpoch===sceneWakeEpoch&&\n    issuedInForeground&&effortClockAccepted&&Number.isSafeInteger(result.worldVersion)&&result.worldVersion>0&&\n    readCity===city&&readCrew===overviewCrew()?{snapshot:data,scope:requestScope,generation:roleGeneration(data),cid:data.me.cid,\n    city:readCity,crew:readCrew,scene:issuedSceneEpoch,traffic:requestEpoch,at:last}:null;"
  },
  {
    "before": "   if(command?.type!=='stride')flushPending();\n   readSceneOnWake()",
    "after": "   if(command?.type!=='stride')flushPending();\n   readSceneOnWake();overviewGrace.flush()"
  },
  {
    "before": "  notice.textContent='';dialog.showModal();show(c!=null?section:data?.me.tram?9:data?.me.assignment?8:data?.me.work?3:0);sync()",
    "after": "  notice.textContent='';dialog.showModal();show(c!=null?section:data?.me.tram?9:data?.me.assignment?8:data?.me.work?3:0);overviewGrace.request()"
  }
];
function unique(src,before,after){
 assert.equal(src.split(before).length,2,'non-unique asset/anchor');
 return src.replace(before,()=>after);
}
export function composeOverviewCandidate(worker){
 assert.equal(sha(worker),WORKER,'use exact R643 checkout of published Worker');
 const parse=s=>new Map([...s.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const path='/city2d-society.js',assets=parse(worker),old=assets.get(path);
 assert.equal(assets.size,262);
 const original=gunzipSync(Buffer.from(old,'base64')).toString('utf8');
 assert.equal(sha(original),BEFORE);
 let candidate=original,inverse;
 for(const h of hooks)candidate=unique(candidate,h.before,h.after);
 assert.equal(sha(candidate),AFTER);
 inverse=candidate;
 for(const h of hooks.slice().reverse())inverse=unique(inverse,h.after,h.before);
 assert.equal(inverse,original);
 const syntax=new SourceTextModule(candidate);
 assert.equal(syntax.moduleRequests.length,29);
 const packed=gzipSync(candidate).toString('base64');
 const token=JSON.stringify(path)+':'+JSON.stringify(old),next=JSON.stringify(path)+':'+JSON.stringify(packed);
 const composed=unique(worker,token,next),rollback=unique(composed,next,token);
 assert.equal(rollback,worker);
 assert.equal(parse(composed).size,262);
 assert.deepEqual([...parse(composed)].filter(([k,v])=>v!==assets.get(k)).map(([k])=>k),[path]);
 return {worker:composed,report:{workerBefore:WORKER,workerCandidate:sha(composed),workerRollback:sha(rollback),
  assetBefore:BEFORE,assetCandidate:AFTER,hunks:hooks.length,unchangedAssets:261,imports:29}};
}
if(process.argv[1]?.endsWith('r643-recent-overview-overlay.mjs')){
 assert(process.argv[2],'Specify the exact read-only R643 Worker file, not a live URL');
 console.log(JSON.stringify(composeOverviewCandidate(readFileSync(process.argv[2],'utf8')).report,null,2));
}
