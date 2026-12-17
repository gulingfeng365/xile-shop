import {recordCooperation} from './testimony.mjs';
import {linkCabinetEvidence,returnCabinetEvidence} from './cabinet-evidence.mjs';
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {freshArmory,takeIntoCustody} from './armory-law.mjs';
import {observeCase,statute} from './statutes.mjs';
import {profile} from '../../site/city2d-reactions.js';
import {seconds,officerAt} from '../../site/city2d-armory.js';
import {inCustody} from '../../site/city2d-law.js';

const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fictionalId=id=>/^civic-(\d+)$/.exec(id)?.[1];
const propertyName=firm=>firm%12===5?'图鉴':'物品';

export const dueForCustody=(file,now)=>!!file&&!inCustody(file)&&file.arrival+5*seconds<=now;

export function npcProperty(s,observers){
 let changed=false;
 const objects=s.lostObjects||[];
 // Let a dropped item settle and give nearby players time to retrieve it first.
 const open=objects.find(q=>!q.considered&&q.droppedAt!=null&&q.droppedAt+22*seconds<=s.now);
 if(open){
  open.considered=true;
  changed=true;
  const people=participantsNear(s,open);
  const resident=people.filter(p=>fictionalId(p.id)!=null&&!p.nurse&&!p.child&&near(p,open)<=44)
   .sort((a,b)=>near(a,open)-near(b,open))[0];
  const index=resident&&Number(fictionalId(resident.id));
  const npc=index==null?null:s.npcs[index];
  if(npc&&!npc.foundProperty&&npc.energy>25&&!inCustody(npc.armory?.case)){
   objects.splice(objects.indexOf(open),1);
   const opportunist=profile(resident).impulse>.53&&(npc.trust??50)<76;
   npc.foundProperty={firm:open.firm,ticket:open.ticket,until:s.now+(opportunist?105:25)*seconds};
   npc.memory=opportunist?'我拿走了地上的'+propertyName(open.firm)+'。':'我捡到了地上的'+propertyName(open.firm)+'，正准备送回去。';
   if(opportunist){
    const point={room:open.room,x:resident.x,y:resident.y,alias:resident.id};
    const evidence=observeCase(s,null,point,'theft','占有他人遗落的'+propertyName(open.firm));
    const event=s.legalEvents.at(-1);
    event.npc=index;
    if(event.enabled){
     linkCabinetEvidence(s,evidence,open.firm,open.ticket);
     event.witness=selectNpcReporter(s,point,resident.id);
     event.after=s.now+5*seconds;
    }
   }
  }
 }
 for(const [index,npc] of s.npcs.entries()){
  const found=npc.foundProperty;
  const file=npc.armory?.case;
  if(file){
   if(dueForCustody(file,s.now)){
    const at=officerAt(file,s.now);
    if(near(at,file.target)<=28){
     takeIntoCustody(s,npc);
     const cooperative=file.criminal&&profile({id:'civic-'+index}).impulse<.62+(npc.trust??50)/300;
     if(cooperative){
      recordCooperation(s,index,{room:file.room,...file.target},observers?.get(index)||[]);
      file.legalStatement=true;
     }
     npc.memory=cooperative?'我主动配合到案，向法院提交了陈述。':'我被警员带走处理了案件。';
     changed=true;
    }
   }
   if(inCustody(file)&&file.stage!=='criminalHold'&&s.now>=file.until){
    delete npc.armory.case;
    npc.memory='我已依法离开拘留场所。';
    changed=true;
   }
  }
  if(found&&(s.now>=found.until||inCustody(file))){
   s.firms[found.firm].onShelf=(s.firms[found.firm].onShelf??4)+1;
   returnCabinetEvidence(s,found.firm,found.ticket);
   delete npc.foundProperty;
   if(!file)npc.memory='我已将捡到的'+propertyName(found.firm)+'送回物品柜。';
   changed=true;
  }
 }
 return changed;
}

export function npcTradeNotice(s,spot,goods,quality,op){
 const vendor=s.npcs[32];
 vendor.armory??=freshArmory();
 vendor.armory.transactions=(vendor.armory.transactions||0)+1;
 if(vendor.armory.transactions%3!==0||!statute(s,'contraband').enabled)return;
 observeCase(s,null,{room:spot.room,x:spot.x+48,y:spot.y,alias:'civic-32'},'contraband',
  op==='illicitBuy'?'向他人出售违禁品':'向他人买入违禁品');
 const event=s.legalEvents.at(-1);
 event.npc=32;
 event.goods=goods;
 event.quality=quality;
 event.witness=selectNpcReporter(s,event,'civic-32');
 event.after=s.now+8*seconds;
}
