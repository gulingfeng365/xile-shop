// Route names, realm labels and public action schemas only. NO database IDs/UIDs.
// A role is mapped from an existing authenticated server principal, never accepted from JSON.
const mode='isolated-nonplayer-v1';
const scene=['start-commute','advance-commute','check-in','wait-for-shift'];
const travel=['start-commute','advance-commute','check-in','wait-for-shift','service-task'];
const workstations=Object.freeze({media:{reporter:['newsdesk'],editor:['newsdesk'],reader:[]},logistics:{warehouse:['issue'],courier:['issue','receive'],dispatcher:['receive']}});
const def=(name,db,roles,actions,choices,format)=>
 Object.freeze({name,db,roles:Object.freeze(roles),actions:Object.freeze(Object.fromEntries(Object.entries(actions).map(([r,a])=>[r,Object.freeze(a)]))),
  choices:Object.freeze(choices),format,path:'/api/world/world63/pop-multi-service/'+name});
export const services=Object.freeze({
 admin:def('admin','POP_ADMIN_PILOT_DB',['clerk','resident'],{clerk:['walk-clerk','check-in','review'],resident:['walk-resident','submit']},{review:['register','amend','copy'],submit:['register','amend','copy']},'admin'),
 judicial:def('judicial','POP_JUDICIAL_PILOT_DB',['clerk','reviewer','visitor'],{clerk:['walk','sign-in','lodge','archive'],reviewer:['walk','sign-in','review'],visitor:['walk']},{lodge:['complete','incomplete','mismatch'],review:['complete','incomplete','mismatch'],archive:['complete','incomplete','mismatch']},'judicial'),
 finance:def('finance','POP_FINANCE_PILOT_DB',['teller','applicant'],{teller:['walk','sign-in','reconcile'],applicant:['walk','submit-statement']},{'submit-statement':['match','mismatch','wrongOwner','duplicateLine'],reconcile:['match','mismatch','wrongOwner','duplicateLine']},'finance'),
 construction:def('construction','POP_CONSTRUCTION_PILOT_DB',['worker','inspector'],{worker:['walk','sign-in','clear','prepare','lay'],inspector:['walk','sign-in','assign','inspect']},Object.fromEntries(['clear','prepare','lay','assign','inspect'].map(k=>[k,['trainingFloorA','trainingFloorB']])), 'construction'),
 logistics:def('logistics','POP_LOGISTICS_PILOT_DB',['warehouse','courier','dispatcher'],{warehouse:[...travel,'receive','sort','handoff'],courier:[...travel],dispatcher:[...travel,'sign']},{'service-task':['issue','receive']},'native'),
 media:def('media','POP_MEDIA_PILOT_DB',['reporter','editor','reader'],{reporter:['start-commute','advance-commute','check-in','wait-for-shift','service-task','listen','file'],editor:['start-commute','advance-commute','check-in','wait-for-shift','service-task','review'],reader:[]},{'service-task':['newsdesk']},'native'),
 utility:def('utility','POP_UTILITY_PILOT_DB',['resident','clerk','technician'],{resident:['walk','report'],clerk:['walk','sign-in','dispatch','verify'],technician:['walk','sign-in','diagnose','replace']},Object.fromEntries(['report','dispatch','diagnose','replace','verify'].map(k=>[k,['fixtureA','fixtureB']])), 'utility'),
 hospitality:def('hospitality','POP_HOSPITALITY_PILOT_DB',['baker','cashier'],{baker:[...scene,'prepare'],cashier:[...scene,'accept','deliver']},{},'native'),
 research:def('research','POP_RESEARCH_PILOT_DB',['researcher','reviewer'],{researcher:[...scene,'collect','submit'],reviewer:[...scene,'review']},{},'native'),
 manufacturing:def('manufacturing','POP_MFG_PILOT_DB',['operator','inspector'],{operator:['seek-work','start-commute','advance-commute','wait-for-shift','check-in','receive','mill','ship'],inspector:['seek-work','start-commute','advance-commute','wait-for-shift','check-in','inspect']},{},'native'),
});
export const multiServiceMode=mode;
export const byPath=path=>Object.values(services).find(x=>x.path===path);
export const uidKey=(m,r)=>'WORLD63_POP_MULTI_'+m.name.toUpperCase()+'_'+r.toUpperCase()+'_UID';
export const flagKey=m=>'WORLD63_POP_MULTI_'+m.name.toUpperCase()+'_ACTIVE';
export function visibleChoices(m,role){return Object.hasOwn(workstations,m.name)?{...m.choices,'service-task':workstations[m.name][role]??[]}:m.choices;}
export function translate(m,role,input){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||!Object.hasOwn(m.actions,role)||!m.actions[role].includes(input.action))return null;
 const {action,revision,choice,requestId}=input;
 if(Object.hasOwn(workstations,m.name)){
  if(travel.includes(action)){
   const needsTask=action==='service-task';
   if(typeof requestId!=='string'||!/^[a-zA-Z0-9_-]{16,96}$/.test(requestId)||Object.keys(input).some(k=>!['action','requestId',...(needsTask?['choice']:[])].includes(k))||(needsTask?!workstations[m.name][role]?.includes(choice):choice!==undefined))return null;
   return needsTask?{action,requestId,task:choice}:{action,requestId};
  }
  if(m.name==='logistics')return Object.keys(input).length===1?{action}:null;
  if(Object.keys(input).some(k=>!['action','choice'].includes(k))||(action==='file'?typeof choice!=='string'||choice.length===0||choice.length>64:choice!==undefined))return null;
  return action==='file'?{action,category:choice}:{action};
 }
 if(['hospitality','research'].includes(m.name)){
  if(scene.includes(action))return Object.keys(input).length===2&&typeof requestId==='string'&&/^[A-Za-z0-9_-]{16,96}$/.test(requestId)?{action,requestId}:null;
  if(m.name==='research'&&action==='submit')return Object.keys(input).length===2&&Number.isInteger(input.answer)&&input.answer>=0&&input.answer<=100000?{action,answer:input.answer}:null;
  return Object.keys(input).length===1?{action}:null;
 }
 if(m.name==='manufacturing'){
  if(Object.keys(input).some(k=>!['action','requestId'].includes(k))||typeof requestId!=='string'||!/^[a-zA-Z0-9_-]{16,96}$/.test(requestId))return null;
  return {action,requestId};
 }
 if(!Number.isSafeInteger(revision)||revision<0||Object.keys(input).some(k=>!['action','revision','choice'].includes(k)))return null;
 const choices=Object.hasOwn(m.choices,action)?m.choices[action]:null;
 if(choices?!choices.includes(choice):choice!==undefined)return null;
 return m.format==='admin'?{op:action,expectedRevision:revision,...(choices?{kind:choice}:{})}:
 {op:action,actor:role,rev:revision,...(choices?{[m.format==='judicial'?'dossier':m.format==='construction'?'job':m.format==='utility'?'fixture':'statement']:choice}:{})};
}
