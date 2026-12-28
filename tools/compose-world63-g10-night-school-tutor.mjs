import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const helper=String.raw`export function nightSchoolTutorEligible(v){
 const s=v?.snapshot,p=v?.project,me=s?.me;
 if(!v?.official||v.readOnly||v.hidden||!v.open||v.rejected||v.tab!==6||v.busy||v.wake||v.queued||
  !s||s.paused!==false||s.trafficClock?.paused!==false||!Number.isSafeInteger(s.worldVersion)||s.worldVersion<1||
  typeof v.scope!=='string'||!/^[a-f0-9]{64}$/.test(v.scope)||s.visualReturnScope!==v.scope||
  typeof me?.cid!=='string'||!me.cid||!Number.isSafeInteger(v.generation)||v.generation<1||
  !Number.isSafeInteger(v.city)||v.city<0||v.city>=63||
  !Number.isSafeInteger(p?.id)||p.id<1||p.city!==v.city||p.kind!=='library'||p.finished!==false||p.volunteered!==false||
  !Number.isSafeInteger(s.tick)||!Number.isSafeInteger(p.due)||p.due<=s.tick||
  !Number.isFinite(me?.energy)||me.energy<10||me.energy>100||
  !Number.isSafeInteger(me.firm)||me.firm<0||!Array.isArray(s.firms))return false;
 if(!s.projects?.includes(p))return false;
 const employer=s.firms[me.firm],training=me.training?.[me.firm];
 return employer?.sector===5||(Number.isFinite(training)&&training>0);
}
`;
const ui=String.raw`  if(world63OwnerPlay&&tab===6&&type==='tutor'){
   const snapshot=data,scope=visualReturnScope,cid=data?.me?.cid,generation=roleGeneration(data),selectedCity=city,scene=sceneWakeEpoch,traffic=trafficFocusEpoch;
   const project=data?.projects?.find(p=>p.id===args.project&&p.city===selectedCity&&p.kind==='library');
   const command={type:'tutor',project:args.project},key=JSON.stringify(command);
   const qualified=()=>nightSchoolTutorEligible({snapshot,project,scope,generation,city:selectedCity,tab,busy:false,wake:false,queued:false,official:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,open:dialog.open,rejected:sessionRejected});
   const same=()=>root.isConnected&&data===snapshot&&visualReturnScope===scope&&data?.me?.cid===cid&&roleGeneration(data)===generation&&city===selectedCity&&sceneWakeEpoch===scene&&trafficFocusEpoch===traffic&&qualified();
   let running=false;
   const b=button(root,label,async()=>{
    // Never queue across a role, city, tab, or scene change. A stale card
    // requires an ordinary read; a failed response never creates a new POST.
    if(running||busy||commandQueue.length||visualReturnPending||!same()||
     pending&&(pending.key!==key||!nightSchoolTutorRetry||nightSchoolTutorRetry.key!==key||
      nightSchoolTutorRetry.scope!==scope||nightSchoolTutorRetry.cid!==cid||nightSchoolTutorRetry.generation!==generation)){
      hint.textContent='当前报名条件或同步状态已经变化，本次未提交。请刷新活动。';return
    }
    running=true;b.disabled=true;b.setAttribute('aria-busy','true');
    nightSchoolTutorRetry={key,scope,cid,generation};
    hint.textContent='正在提交本次夜校志愿报名…';
    try{const result=await sync(command);
     if(pending?.key!==key)nightSchoolTutorRetry=null;
     if(root.isConnected&&visualReturnScope===scope&&data?.me?.cid===cid&&roleGeneration(data)===generation&&!document.hidden)
      hint.textContent=result?.error||'请核对当前活动参与状态；本次操作不授予技能证书或工资。';
    }catch{if(root.isConnected&&same())hint.textContent='尚未确认，请刷新活动后核对。'}
    finally{running=false;b.setAttribute('aria-busy','false');if(root.isConnected)b.disabled=!same()||busy||!!commandQueue.length}
   },disabled||!qualified());
   const hint=el(root,'small','需至少10点体力，教育从业或当前职业已有培训资格。报名仅一次，不授予工资或证书。');
   hint.setAttribute('role','status');
   button(root,'刷新活动',()=>{if(root.isConnected&&!busy&&dialog.open&&tab===6&&city===selectedCity&&!document.hidden)void sync()});
   return b
  }
`;
export function composeNightSchoolTutor(source,expected){
 if(sha(source)!==expected)throw Error('exact host pin required');
 let output=source;const changes=[];
 const edit=(before,after)=>{if(output.split(before).length!==2)throw Error('unique anchor missing');
  output=output.replace(before,after);changes.push({before,after});};
 edit('export function createWorld63VolunteerPending({current}){',helper+'\nexport function createWorld63VolunteerPending({current}){');
 edit(' const action=(root,label,type,args={},disabled=false)=>{',' let nightSchoolTutorRetry=null;\n const action=(root,label,type,args={},disabled=false)=>{\n'+ui);
 edit("action(box,'来讲一堂课','tutor',args);","action(box,'来讲一堂课','tutor',args,me.energy<10);");
 return {source:output,changes,sha256:sha(output),originalSha256:expected};
}
export function undoNightSchoolTutor(source,changes,expected){
 for(const {before,after} of [...changes].reverse()){if(source.split(after).length!==2)throw Error('unique inverse missing');source=source.replace(after,before);}
 if(sha(source)!==expected)throw Error('inverse hash mismatch');return source;
}
