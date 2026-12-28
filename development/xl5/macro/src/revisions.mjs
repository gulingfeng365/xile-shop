// Read-only materialization of the statistics owner's settled month
// snapshots. This adapter neither issues IDs nor accepts business records
// from a client. All revisions, including repeats, are fetched by reference.
export const inputSource='statistics.settlements';
export const cohorts=Object.freeze(['activity','registered','approved-model']);
export const validId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
export const validMonth=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x);
export const nat=x=>Number.isSafeInteger(x)&&x>=0;
export function insist(test,reason){if(!test)throw Error(reason)}
export function shape(v,fields){
  insist(v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).sort().join(' ')===
    fields.split(' ').sort().join(' ')&&fields.split(' ').every(k=>Object.hasOwn(v,k)),'record shape');
}
function ordered(v,depth=0){
  insist(depth<16,'invalid nesting');
  if(Array.isArray(v))return Array.from(v,q=>ordered(q,depth+1));
  if(v&&typeof v==='object'){
    insist(Object.getPrototypeOf(v)===Object.prototype,'object type');
    return Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k],depth+1)]));
  }
  insist(v===null||typeof v==='string'||typeof v==='boolean'||Number.isSafeInteger(v),'invalid snapshot scalar');
  return v;
}
export const canonical=v=>JSON.stringify(ordered(v));
export async function fingerprint(v){
  const bytes=new TextEncoder().encode(canonical(v));
  const result=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(result),b=>b.toString(16).padStart(2,'0')).join('');
}
const same=(a,b)=>a.worldId===b.worldId&&a.epoch===b.epoch;
export function requireHead(head){
  insist(head&&validId(head.worldId)&&validId(head.epoch)&&nat(head.worldMs)&&validMonth(head.through)&&
    typeof head.isolated==='boolean','invalid settled scope');
}
function reference(v){
  shape(v,'source eventId revision');
  insist(v.source===inputSource&&validId(v.eventId)&&nat(v.revision)&&v.revision>0,'revision reference');
  return v;
}
function validateEvent(e,ref,head,prior){
  shape(e,'schemaVersion worldId epoch source eventId revision worldMs scope visibility kind payload');
  shape(e.scope,'period cohort synthetic');
  insist(e.schemaVersion===1&&same(e,head)&&e.source===ref.source&&e.eventId===ref.eventId&&
    e.revision===ref.revision&&nat(e.worldMs)&&e.worldMs>=(head.epochAt??0)&&e.worldMs<=head.worldMs,'event mismatch');
  const {period,cohort,synthetic}=e.scope;
  insist(validMonth(period)&&period<=head.through&&cohorts.includes(cohort)&&synthetic===head.isolated,'snapshot scope');
  insist(['owner','public'].includes(e.visibility)&&(cohort==='activity'||e.visibility==='owner'),'visibility');
  insist(e.kind==='statistics.settled-month'&&e.payload?.settled===true||
    e.kind==='statistics.withdrawn'&&e.payload===null,'not a settled month');
  if(prior){
    insist(canonical(prior.scope)===canonical(e.scope)&&prior.worldMs<=e.worldMs,'moved revision');
    insist(prior.kind!=='statistics.withdrawn'||e.kind==='statistics.withdrawn','withdrawn reference');
  }
}
const refOf=e=>({source:e.source,eventId:e.eventId,revision:e.revision});
const keyOf=(head,ref)=>JSON.stringify([head.worldId,head.epoch,ref.source,ref.eventId]);
const min=(a,b)=>a===null||b<a?b:a;

export function revisionReader({head,readRevision,onAlarm=()=>{},validatePayload}){
  requireHead(head);
  head=structuredClone(head);
  insist(typeof readRevision==='function'&&typeof validatePayload==='function','missing authority');
  const histories=new Map(),holds=new Map();
  let busy=false,restoring=false,earliest=null;
  const alarm=(reason,rev)=>{
    // No raw event, player, query text or scope is logged.
    try{onAlarm({component:'xl5_macro_revisions',reason,revision:rev})}catch{}
  };
  async function sync(notice){
    insist(!restoring,'restore in progress');
    return readNotice(notice);
  }
  async function readNotice(notice){
    const ref=reference(structuredClone(notice)),key=keyOf(head,ref);
    if(busy)throw Error('refresh in progress');
    const history=histories.get(key)??[],last=history.at(-1);
    if(last&&ref.revision<last.revision)return 'stale';
    busy=true;
    try{
      const next=history.slice();
      const first=last?.revision===ref.revision?ref.revision:history.length+1;
      for(let rev=first;rev<=ref.revision;rev++){
        const r={...ref,revision:rev};
        const raw=await readRevision({...r,worldId:head.worldId,epoch:head.epoch});
        if(!raw)throw Error('missing revision');
        const candidate=structuredClone(raw);
        if(last?.revision===rev){
          if(canonical(candidate)!==canonical(last)){
            holds.set(key,{reason:'conflict',revision:rev});
            alarm('revision-conflict',rev);
            return 'quarantined';
          }
          const held=holds.get(key);
          if(held?.reason==='reread'&&held.revision<=rev)holds.delete(key);
          if(holds.has(key))return 'quarantined';
          return 'replay';
        }
        validateEvent(candidate,r,head,next.at(-1));
        if(candidate.payload)validatePayload(candidate);
        canonical(candidate);
        next.push(candidate);
      }
      histories.set(key,next);
      if((holds.get(key)?.revision??0)<=ref.revision)holds.delete(key);
      earliest=min(earliest,next.at(-1).scope.period);
      return next.at(-1).kind==='statistics.withdrawn'?'withdrawn':'applied';
    }catch{
      const held=holds.get(key);
      if(!held||held.revision<ref.revision)holds.set(key,{reason:'reread',revision:ref.revision});
      alarm('invalid-or-missing-revision',ref.revision);
      return 'reread';
    }finally{busy=false}
  }
  function snapshot(){
    insist(!restoring&&!busy&&!holds.size,'revision unavailable');
    const history=Array.from(histories.values(),a=>a.at(-1));
    const sorted=history.filter(e=>e.kind==='statistics.settled-month')
      .sort((a,b)=>a.scope.period.localeCompare(b.scope.period)||a.scope.cohort.localeCompare(b.scope.cohort));
    const seen=new Set();
    for(const e of sorted){
      const slot=e.scope.cohort+'/'+e.scope.period;
      insist(!seen.has(slot),'duplicate month');seen.add(slot);
    }
    return {earliest,events:structuredClone(sorted)};
  }
  // The original service retains the raw versions. A checkpoint contains
  // just references and digests so a restart must re-authenticate them.
  async function checkpoint(){
    snapshot();
    const historiesCopy=[...histories.values()];
    const audit=[];
    for(const chain of historiesCopy)for(const e of chain)audit.push({...refOf(e),digest:await fingerprint(e)});
    const record={schema:'xl5_macro_audit_1',worldId:head.worldId,epoch:head.epoch,isolated:head.isolated,audit};
    return {...record,auditDigest:await fingerprint(record)};
  }
  async function restore(saved){
    insist(!restoring&&!histories.size&&!busy&&!holds.size&&saved?.schema==='xl5_macro_audit_1'&&same(saved,head)&&
      saved.isolated===head.isolated&&Array.isArray(saved.audit),'checkpoint mismatch');
    const {schema,worldId,epoch,isolated,audit,auditDigest}=structuredClone(saved);
    restoring=true;
    try{
      insist(auditDigest===await fingerprint({schema,worldId,epoch,isolated,audit}),'incomplete audit');
      for(const line of audit){
        shape(line,'source eventId revision digest');
        const size=histories.get(keyOf(head,line))?.length??0;
        insist(line.revision===size+1,'revision order');
        const action=await readNotice(refOf(line));
        insist(['withdrawn','applied'].includes(action),'revision order');
        const history=histories.get(keyOf(head,line));
        insist(history.length===line.revision&&await fingerprint(history.at(-1))===line.digest,'history changed');
      }
    }catch(e){
      histories.clear();holds.set('recovery',{reason:'restore'});alarm('restore',0);throw e;
    }finally{restoring=false}
  }
  function advanceHead(next){
    requireHead(next);
    insist(!busy&&!restoring&&same(head,next)&&head.isolated===next.isolated&&head.epochAt===next.epochAt&&
      next.through>=head.through&&next.worldMs>=head.worldMs&&next.worldVersion>=head.worldVersion,'head rollback');
    head=structuredClone(next);
  }
  return {sync,snapshot,checkpoint,restore,advanceHead,acknowledge(){earliest=null}};
}
