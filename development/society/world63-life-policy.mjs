// Bound to the authenticated owner-mode World63 Worker dispatch; never read
// from a browser-supplied command, query, UI toggle or world clock sample.
export const world63LifePolicy=Object.freeze({mortality:'disabled',revision:'development-nonlethal-v1'});
// Development combat recovery: 10 real seconds. World clock rate is 50, so
// 10_000 real ms equals 500_000 world-ms on s.now. Players, NPCs and police
// all use this window. Permanent death and identity replacement stay off.
export const combatRecoverRealMs=10_000;
export const worldClockRate=50;
export const combatRecoverWorldMs=combatRecoverRealMs*worldClockRate;
export const world63NpcCombatPolicy=Object.freeze({
 npcDamage:'applied',recoverMs:combatRecoverWorldMs,recoverRealMs:combatRecoverRealMs,
 revision:'development-combat-recover-10s-v1'
});
export const npcTakesActualCombatDamage=policy=>policy?.npcDamage!=='feedback-only';
export const npcCombatRecoverMs=policy=>Number.isSafeInteger(policy?.recoverMs)?policy.recoverMs:combatRecoverWorldMs;
export const combatRecoverRemainRealMs=(recoverAt,now)=>Math.max(0,Math.ceil(((recoverAt??0)-now)/worldClockRate));
export const continuationBlocked=policy=>policy?.mortality==='disabled';
export const continuationBlockedMessage='开发阶段暂停角色死亡与接续，现有历史记录不变。';
const terminal=p=>p?.incident?.stage==='dead'||p?.lifeStatus==='deceased'||p?.deceased===true;
// An NPC momentarily at zero health is knocked out, not removed from society.
export function world63LifeSnapshot(state){
 const people=new Map(Object.entries(state.people??{}).map(([id,p])=>[
  id,{terminal:terminal(p),zeroHealth:Number.isFinite(p?.health)&&p.health<=0,cid:p?.cid,generation:p?.generation??1}
 ]));
 const npc=(state.npcs??[]).map(n=>n?{id:n.cid??n.id??null,generation:n.generation??1,terminal:terminal(n)}:null);
 return {people,npc};
}
export function world63LifeUnchanged(before,state){
 const after=world63LifeSnapshot(state);
 // Do not silently create replacements, remove records, or revive the
 // historical terminal roles. Their files are maintained for future review.
 if(before.people.size!==after.people.size||before.npc.length!==after.npc.length)return false;
 for(const [id,p] of before.people){
  const q=after.people.get(id);
  if(!q||q.terminal!==p.terminal||(!p.zeroHealth&&q.zeroHealth)||q.cid!==p.cid||q.generation!==p.generation)return false;
 }
 return before.npc.every((a,i)=>{
  const b=after.npc[i];
  return a===null?b===null:!!b&&a.id===b.id&&a.generation===b.generation&&a.terminal===b.terminal
 })
}
