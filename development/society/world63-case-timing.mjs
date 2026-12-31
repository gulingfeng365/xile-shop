// One attempt, one authenticated world sample. Never bind request data, a
// projected browser clock, a historical catch-up tick or a shared global rate.
const contexts=new WeakMap();
export function bindCaseTiming(state,clock,cooperating){
 const legacy=clock?.protocol===undefined&&clock?.motionMs===undefined&&clock?.rate===50;
 if(legacy&&clock.paused===false&&Number.isSafeInteger(clock.worldMs)&&clock.worldMs>=state.now){
  contexts.set(state,{cooperating,at:clock.worldMs,second:50000,people:new Set(Object.values(state.people))});
  return;
 }
 if(clock?.protocol!=='world63-dual-phase-v1'||clock.paused!==false||
    ![1.5,50].includes(clock.rate)||!Number.isSafeInteger(clock.motionMs)||clock.motionMs<0||
    !Number.isSafeInteger(clock.revision)||clock.revision<0||!Number.isSafeInteger(clock.worldMs)||
    clock.worldMs<state.now)return;
 const people=new Set(Object.values(state.people));
 const before=clock.rate===1.5?new Map(Array.from(people,p=>[p,p?.combatInjuredAt])):null;
 contexts.set(state,{at:clock.worldMs,second:clock.rate*1000,cooperating,people,before});
}
export function caseSecond(state,person,legacy){
 const sample=contexts.get(state);
 return sample?.at===state.now&&sample.people.has(person)?sample.second:legacy;
}
export function protectCooperation(state,protectedActors){
 const actor=contexts.get(state)?.cooperating;
 if(actor)protectedActors.add(actor);
}

// The national surface resolver can come from a separate Worker module.
// Only normalize the legacy three-second arrival it just created.
export function finishDispatch(state,actor,previous){
 const c=actor?.armory?.case;
 if(!c||c===previous||c.stage!=='dispatch'||c.arrival!==state.now+150000||
    c.offences?.at(-1)?.at!==state.now)return;
 c.arrival=state.now+3*caseSecond(state,actor,50000);
}

// Some formal hits originate in separately bundled surface resolvers.
// At the commit boundary normalize only a fresh ten-second player timer.
// Existing deadlines and earlier ticks must round-trip unchanged.
export function finishPlayerInjuries(state){
 const sample=contexts.get(state);
 if(!sample?.before||sample.at!==state.now)return;
 for(const [player,previous] of sample.before){
  if(!player||previous===state.now||player.combatInjuredAt!==state.now||
     player.combatRecoverAt!==state.now+500000)continue;
  player.combatRecoverAt=state.now+10*sample.second;
  if(player.combatKnockdown?.until===state.now+500000)
   player.combatKnockdown.until=player.combatRecoverAt;
 }
}
