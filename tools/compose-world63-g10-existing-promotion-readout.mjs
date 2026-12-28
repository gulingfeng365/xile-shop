import {createHash} from 'node:crypto';
// #1010 narrow extraction: read-only explanation for existing promotion.
// The actual current owner apply case checks current employer, same-firm
// recorded xp+training >= role.requires and firm.reputation >= 50.
// This is NOT appointment, vacancy, certificate, payroll or a new training owner.
export const promotionUnknown='任命资历待核实 · 请读取当前本人正式记录。此处不产生任命或工资。';
export function readExistingPromotionEvidence(snapshot,firm,role,job){
 const nat=v=>Number.isSafeInteger(v)&&v>=0;
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const me=snapshot?.me,company=Array.isArray(snapshot?.firms)?snapshot.firms[firm]:null;
 if(!nat(firm)||!nat(role)||!record(me)||!record(company)||!record(job)||!nat(job.requires)||job.requires===0||
    !(me.firm===null||nat(me.firm))||!record(me.xp)||
    !(me.training===undefined||record(me.training))||!Number.isFinite(company.reputation)||company.reputation<0)return null;
 const value=(map,key)=>map===undefined||!Object.hasOwn(map,key)?0:map[key];
 const xp=value(me.xp,firm),training=value(me.training,firm);
 if(!nat(xp)||!nat(training)||!nat(xp+training))return null;
 const sameFirm=me.firm===firm,required=job.requires,shortfall=Math.max(0,required-xp-training),reputation=company.reputation;
 return {xp,training,trainingRecorded:me.training!==undefined&&Object.hasOwn(me.training,firm),required,shortfall,sameFirm,reputation,
  meetsThree:sameFirm&&shortfall===0&&reputation>=50};
}
export function promotionEvidenceLabel(e,version){
 if(!e||!Number.isSafeInteger(version)||version<1)return '任命资历待核实 · 请读取当前本人正式记录。此处不产生任命或工资。';
 const history='本单位履历 '+e.xp+' 班，原实训计入 '+e.training+(e.trainingRecorded?'':'（无对应登记，原规则计0）')+'，门槛 '+e.required+'；'+
  (e.sameFirm?(e.shortfall?'尚差 '+e.shortfall:'履历门槛已达到'):'当前任职单位不同，须先在本单位任职（历史履历不能单独取得任命）')+'；单位信誉 '+e.reputation+' / 原门槛 50'+(e.reputation>=50?'（达到）':'（不足）')+'。';
 return '正式版本 '+version+' · '+history+(e.meetsThree?'三项原任命条件已满足，':'三项原任命条件尚未全部满足，')+'是否可以申请、空岗及任命结果仍以原服务核验；不新增资格或工资。';
}
export function promotionOverviewVerified({snapshot,previous,ticket,city,crew,scene,traffic,scope,current,busy,pending}){
 if(!current||busy||pending||!snapshot||!ticket||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    typeof ticket.cid!=='string'||!ticket.cid||!Number.isSafeInteger(ticket.generation)||ticket.generation<1)return false;
 return snapshot.preview===false&&snapshot.paused===false&&snapshot.trafficClock?.paused===false&&
  snapshot.visualReturnScope===scope&&snapshot.me?.cid===ticket.cid&&snapshot.me?.generation===ticket.generation&&
  Number.isSafeInteger(snapshot.worldVersion)&&snapshot.worldVersion>0&&
  previous?.snapshot===snapshot&&previous.scope===scope&&previous.cid===ticket.cid&&previous.generation===ticket.generation&&
  previous.city===city&&previous.crew===crew&&previous.scene===scene&&previous.traffic===traffic&&
  ticket.scope===scope&&ticket.scene===scene&&ticket.traffic===traffic;
}
export const expectedR850='d177396e343c0e3e5a27262b76c7c0f70226b2db3229360846ab16239f391407';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeExistingPromotionReadout(host,expected=expectedR850){
 if(sha(host)!==expected)throw Error('wrong exact verified promotion host');
 let s=host;const edits=[];
 function once(a,b){if(s.split(a).length!==2)throw Error('nonunique read-only promotion anchor '+a.slice(0,100));s=s.replace(a,()=>b);edits.push([a,b])}
 const support=' function renderOfficialShelf(){';
 once(support,` const g10ReadPromotionEvidence=${readExistingPromotionEvidence.toString()};
 const g10PromotionEvidenceLabel=${promotionEvidenceLabel.toString()};
 const g10PromotionOverviewVerified=${promotionOverviewVerified.toString()};
 function g10ClearPromotionReadouts(){
  for(const node of body.querySelectorAll('[data-g10-appointment-proof]'))node.textContent=${JSON.stringify(promotionUnknown)};
  for(const node of body.querySelectorAll('[data-g10-appointment-refresh]'))node.disabled=true;
 }
 dialog.addEventListener('close',g10ClearPromotionReadouts);
 document.addEventListener('visibilitychange',g10ClearPromotionReadouts);
 window.addEventListener('pagehide',g10ClearPromotionReadouts);
 window.addEventListener('xile-npc-communication-scope',g10ClearPromotionReadouts);
`+support);
 const reset="  body.querySelector('[data-personal-journal]')?.remove()";
 once(reset,reset+';\n  g10ClearPromotionReadouts()');
 const ticket='    const recruitmentTicket={role:volunteerScope(),snapshot:data,city,sector,firm,tab};';
 once(ticket,ticket+`
    const g10PromotionRows=[];
    const g10PromotionCurrent=()=>world63OwnerPlay&&!world63ReadOnly&&volunteerCurrent(recruitmentTicket.role)&&
     recruitmentTicket.snapshot===data&&recruitmentTicket.city===city&&recruitmentTicket.sector===sector&&
     recruitmentTicket.firm===firm&&recruitmentTicket.tab===tab&&tab===1&&
     !visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!sessionRejected&&!syncAfterError&&sceneClock.ready();
    const g10PromotionVerified=()=>g10PromotionOverviewVerified({snapshot:data,previous:lastVerifiedOverview,ticket:recruitmentTicket.role,
     city,crew:overviewCrew(),scene:sceneWakeEpoch,traffic:trafficFocusEpoch,scope:visualReturnScope,current:g10PromotionCurrent(),busy,pending});
`);
 const row="     if(rule.threshold&&!j.requires)el(row,'p','原要求 '+rule.threshold+' 题 · 毕业院校减免 '+rule.bonus+' · 专业实训减免 '+rule.specialty+' · 履历减免 '+rule.practice+(rule.civil?' · 公务员至少答对一题':''));";
 once(row,`     if(world63OwnerPlay&&j.requires>0){
      const line=el(row,'small',${JSON.stringify(promotionUnknown)});line.dataset.g10AppointmentProof='';
      g10PromotionRows.push({line,job:j,role:i});
     }
`+row);
 const end="     },blocked)\n    });\n   }else{\n    el(r,'p','公司资金 ";
 once(end,`     },blocked)
    });
    if(g10PromotionRows.length){
     const refresh=button(r,'刷新任命资历（只读）',()=>{
      if(g10PromotionCurrent()&&!busy&&!pending)void sync()
     });
     refresh.dataset.g10AppointmentRefresh='';
     const oldUpdate=updateIndustryControls;
     updateIndustryControls=()=>{
      oldUpdate?.();
      const ready=g10PromotionVerified();
      for(const item of g10PromotionRows){
       if(item.line.isConnected)item.line.textContent=ready?g10PromotionEvidenceLabel(g10ReadPromotionEvidence(data,firm,item.role,item.job),data.worldVersion):${JSON.stringify(promotionUnknown)};
      }
      refresh.disabled=!g10PromotionCurrent()||busy||!!pending;
     };
     updateIndustryControls();
    }
   }else{
    el(r,'p','公司资金 `);
 let reverse=s;for(const [a,b] of edits.slice().reverse()){if(reverse.split(b).length!==2)throw Error('nonunique promotion inverse');reverse=reverse.replace(b,()=>a)}
 if(reverse!==host)throw Error('promotion inverse mismatch');
 return {output:s,before:expected,after:sha(s),edits,inverseExact:true};
}
