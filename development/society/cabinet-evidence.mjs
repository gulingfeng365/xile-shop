// Private custody-to-evidence links. Only a committed inventory transition may
// call this module; a claimed return or a scene position alone proves nothing.
const positive=n=>Number.isSafeInteger(n)&&n>0;
const valid=(s,firm,ticket)=>Number.isSafeInteger(firm)&&firm>=0&&!!s.firms?.[firm]&&positive(ticket);
const own=(obj,id)=>typeof id==='string'&&obj&&Object.hasOwn(obj,id)?obj[id]:null;

export function linkCabinetEvidence(s,number,firm,ticket){
 if(!valid(s,firm,ticket))return false;
 const e=s.legalEvents?.at(-1);
 if(!positive(number)||e?.number!==number||e.law!=='theft'||e.enabled!==true)return false;
 const actor=own(s.people,e.actor)?e.actor:null,npc=e.actor==null&&Number.isSafeInteger(e.npc)&&e.npc>=0&&s.npcs?.[e.npc]?e.npc:null;
 if(actor===null&&npc===null)return false;
 const k=firm+':'+ticket,idx=s.cabinetEvidence??={};
 const linked=idx[k]??=[];
 if(linked.some(row=>row.number===number))return false;
 // A cabinet checkout and the subsequent NPC retention are distinct
 // observations of one asset. Keep the first and last if more are generated.
 linked.push({number,actor,npc,at:e.at,revision:e.revision});
 if(linked.length>2)linked.splice(1,linked.length-2);
 return true;
}

export function returnCabinetEvidence(s,firm,ticket,at=s.now){
 if(!valid(s,firm,ticket)||!Number.isSafeInteger(at)||at<0)return false;
 const key=firm+':'+ticket,linked=s.cabinetEvidence?.[key];
 if(!Array.isArray(linked)||!linked.length)return false;
 delete s.cabinetEvidence[key];
 for(const link of linked){
  const assertSame=row=>row?.law==='theft'&&row.revision===link.revision;
  const e=s.legalEvents?.find(row=>assertSame(row)&&row.number===link.number&&row.at===link.at);
  if(e&&e.propertyReturnedAt===undefined)e.propertyReturnedAt=at;
  const who=link.actor===null?s.npcs?.[link.npc]:own(s.people,link.actor);
  const charge=who?.armory?.case?.offences?.find(row=>assertSame(row)&&row.evidence===link.number&&row.occurredAt===link.at);
  if(charge&&charge.propertyReturnedAt===undefined)charge.propertyReturnedAt=at;
 }
 return true;
}
