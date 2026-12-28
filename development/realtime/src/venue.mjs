// A per-connection projection of an existing, recipient-specific owner feed.
// No permission, membership, speaker, vote or message is created here.
import {activityView,ActivityCursor} from './assembly.mjs';
import {sameActor} from './access.mjs';
import {label,positive,natural,validRoom,generation} from './protocol.mjs';

const states=new Set(['pending','active','ended']);
const kinds=new Set(['placard','flag','slogan','applause','speech','follow','stop','end']);
const plain=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\x00-\x1f]/.test(v);
const matches=(p,g)=>p.world===g.world&&p.epoch===g.epoch&&p.room===g.room;
function visibleEvent(source,g,viewer,allowed,at){
 if(!source||source.assembly!==g.id||source.audience!==g.audience||
    !matches(viewer,source)||!label(source.id)||!kinds.has(source.kind)||
    !natural(source.at)||source.at>at||!positive(source.until)||source.until<=at||
    source.until-source.at>30000||allowed(viewer,g,source)!==true)return null;
 const {id,kind,until}=source;
 if(['speech','slogan','placard'].includes(kind)&&!plain(source.text,240))return null;
 return {id,kind,until,assembly:g.id,at:source.at,
  ...(['speech','slogan','placard'].includes(kind)?{text:source.text}:{})};
}

// supplied by the authenticated host. Rebind on a change of identity,
// room, role or event. Version is the owner's revision, not the socket seq.
export function venueSubscription(region,c,grant,{permitted,read,id=generation}){
 const g=Object.freeze({...grant}),p={...c.actor},token=c.generation,scope=id();
 if(!positive(g.id)||!validRoom(g.room)||!matches(p,g)||!label(g.audience)||!label(scope)||
    !['square','session'].includes(g.kind)||g.kind==='square'&&(g.room!=='street'||!natural(g.city))||
    g.kind==='session'&&g.room==='street')throw Error('venue grant');
 let last=0,stamp=-1,ended=false,cancelled=false,serial=0;
 function valid(){
  return !cancelled&&c.ready&&!c.frozen&&c.generation===token&&
   sameActor(p,c.actor)&&p.owner===c.actor.owner&&matches(c.actor,g)&&
   region.check(c,region.now())&&permitted(c.actor,g)===true;
 }
 function close(){
  if(cancelled)return;
  cancelled=true;serial++;
  if(last&&!c.closed&&c.generation===token)region.send(c,{type:'venue-off',generation:token,scope});
 }
 async function refresh(){
  if(ended||cancelled)return false;
  const run=++serial;
  try{
   if(!valid()){close();return false}
   const packet=await read(c.actor,g,last);
   if(run!==serial)return false;
   if(!valid()){close();return false}
   // Archive-only federal ballots and private municipal receipts are not
   // an active programme. Never serialize an opaque service response.
   if(!packet||packet.readOnly||packet.id!==g.id||packet.audience!==g.audience||
      !matches(c.actor,packet)||packet.alias!==p.alias||packet.life!==p.life||
      !positive(packet.version)||!natural(packet.at)||packet.at<stamp||
      !Array.isArray(packet.effects)||packet.effects.length>128){close();return false}
   const {id,version,at}=packet;
   if(version<=last)return false;
   let state;
   if(g.kind==='square'){
    if(packet.event?.id!==id||packet.event.city!==g.city||!natural(packet.event.start)||
      !natural(packet.event.end)||!plain(packet.event.slogan,64)||!plain(packet.event.host,96)||
      !natural(packet.event.kind)||!natural(packet.event.turnout)){
     close();return false;
    }
    state=activityView(packet.event,c.actor,at,{version,permitted:()=>permitted(c.actor,g,packet.event)});
   }else if(states.has(packet.phase)&&permitted(c.actor,g,packet)===true){
    state={id,version,at,phase:packet.phase};
   }
   if(!state){close();return false}
   // Leaving the square must also clear text from a previous delta.
   if(g.kind==='square'&&!state.nearby){state.slogan=null;state.host=null}
   const full=!last||packet.base!==last;
   const effects=[];
   if(!full&&(g.kind==='session'||state.nearby||state.phase==='ended'))for(const e of packet.effects){
    const view=visibleEvent(e,g,c.actor,permitted,at);
    if(view&&!effects.some(x=>x.id===view.id))effects.push({...view,scope});
   }
   if(!valid()){close();return false}
   const frame={...state,scope,base:full?0:last,effects};
   if(!region.send(c,{type:'venue',generation:token,frame})){close();return false}
   stamp=at;last=version;ended=state.phase==='ended';
   return true;
  }catch{if(run===serial)close();return false}
 }
 return {scope,refresh,close};
}

// A new grant supplies a fresh scope. After revocation an old snapshot,
// even on the same connection, cannot restore a private view.
export function venueReceiver({scope,handle,allowed,render,repair,clear}){
 let closed=false;
 const cursor=new ActivityCursor({scope,allowed,render,repair});
 function close(){
  if(!closed){closed=true;cursor.reset();clear()}
 }
 function receive(q,now){
  if(q?.generation!==handle||!['venue','venue-off'].includes(q.type))return false;
  if(closed)return true;
  if(q.type==='venue-off'){
   if(q.scope===scope)close();
   return true;
  }
  const f=q.frame;
  if(!f||f.scope!==scope)return true;
  if(!allowed(f)){close();return true}
  if(!natural(now)||!natural(f.at)||f.at>now||!natural(f.base))return false;
  if(f.base===0)cursor.full(f);
  else cursor.apply(f,now);
  return true;
 }
 return {receive,close,get current(){return cursor.current}};
}
