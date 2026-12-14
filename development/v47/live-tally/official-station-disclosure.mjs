// Compile once from the frozen, verified plan. Tokens never depend on results;
// reserving an immutable cohort protects against differencing across refreshes.
const validId=/^[A-Za-z0-9_-]{1,64}$/;
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=200000000;
const goodId=s=>typeof s==='string'&&validId.test(s);
const make=()=>({yes:0,no:0});
const need=(v,m)=>{if(!v)throw Error('official-disclosure:'+m);};
const totalsOk=x=>x&&count(x.yes)&&count(x.no)&&count(x.valid)&&x.yes+x.no===x.valid;
export function freezeDisclosureCohort({stations,threshold=10,onlineStationId='national-online'}={}){
 need(Number.isSafeInteger(threshold)&&threshold>=10&&threshold<=1000&&Array.isArray(stations)&&stations.length>0&&stations.length<=5000,
  'bad-frozen-policy');
 const known=new Map();
 for(const s of stations){
  need(goodId(s?.id)&&!known.has(s.id)&&count(s.registered?.player)&&count(s.registered?.politicalNpc),'bad-frozen-station');
  known.set(s.id,{registered:{player:s.registered.player,politicalNpc:s.registered.politicalNpc}});
 }
 const ranked=[...stations].filter(s=>s.id!==onlineStationId&&s.registered.politicalNpc>0).sort((a,b)=>
  b.registered.politicalNpc-a.registered.politicalNpc||(a.id<b.id?-1:a.id>b.id?1:0));
 // Always reserve at least one high-volume NPC station and the player online
 // station if present; never reveal this cohort's direction before the close.
 const held=new Set(ranked.length?[ranked[0].id]:[]);
 if(known.has(onlineStationId))held.add(onlineStationId);
 // A future mixed station must not accidentally decompose the private actor group.
 for(const [id,s] of known)if(s.registered.player>0)held.add(id);
 const separate=known.has(onlineStationId)&&[...known].every(([id,s])=>
  id===onlineStationId?s.registered.politicalNpc===0:s.registered.player===0);
 return Object.freeze({
  project({phase,reconciled,certified}={}){
   const total=known.size;
   if(!['counting','counted-awaiting-certification','certified'].includes(phase))
    return {stations:{total,completed:null,results:[]},player:null,politicalNpc:null,combined:null};
   need(Array.isArray(reconciled)&&reconciled.length<=total,'bad-reports');
   const done=new Set(),visible=[],hidden=make(),sum=make();
   let safeReserve=false,allAbove=true;
   for(const s of reconciled){
    need(known.has(s?.id)&&!done.has(s.id)&&count(s.yes)&&count(s.no),'bad-station-tally');
    const expected=known.get(s.id);
    need(s.yes+s.no<=expected.registered.player+expected.registered.politicalNpc,'station-count-exceeds-roll');
    done.add(s.id);sum.yes+=s.yes;sum.no+=s.no;
    if(s.yes+s.no<threshold)allAbove=false;
    if(s.id===ranked[0]?.id&&s.yes+s.no>=threshold&&s.yes>=2&&s.no>=2)safeReserve=true;
    if(held.has(s.id)||s.yes+s.no<threshold){hidden.yes+=s.yes;hidden.no+=s.no;continue;}
    visible.push(s);
   }
   const envelope={stations:{total,completed:done.size,results:visible},combined:null,player:null,politicalNpc:null};
   if(phase!=='certified'||done.size!==total||certified?.verified!==true)return envelope;
   const {combined,player,politicalNpc}=certified;
   need([combined,player,politicalNpc].every(totalsOk)&&player.yes+politicalNpc.yes===combined.yes&&player.no+politicalNpc.no===combined.no
    &&sum.yes===combined.yes&&sum.no===combined.no,'tally-disagrees');
   // Even the final national figure is withheld if subtraction would
   // determine a tiny or unanimous hidden cohort's direction.
   if(allAbove&&separate&&player.valid>=threshold&&politicalNpc.valid>=threshold){
    // Only unseal the reserved reports once *every* member is independently
    // publishable and the certificate is final. Never rotate the reserve.
    envelope.stations.results=reconciled.slice();
    envelope.combined=combined;envelope.player=player;envelope.politicalNpc=politicalNpc;
   }else if(separate&&safeReserve&&hidden.yes+hidden.no>=threshold&&hidden.yes>=2&&hidden.no>=2){
    // Both source totals stay null: one plus the national sum recovers the other.
    envelope.combined=combined;
   }
   return envelope;
  }
 });
}
