import {DIMS,normalizeInput,validateMeaning} from './meaning.mjs';
const rng=(seed)=>{let h=2166136261;for(const c of seed){h^=c.codePointAt(0);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);return (h^(h>>>16))>>>0;};
export const REGISTRY=Object.freeze(Array.from({length:150},(_,i)=>'NPC-'+String(i+1).padStart(3,'0')));
export const NPC_MODEL='xile-pilot-preferences-v1';
// Fixed fictional parameters. No registered player data or attributes are used.
export function profiles(){
 return REGISTRY.map(npc=>({npc,weights:Object.fromEntries(DIMS.map(d=>[d,1+(rng(NPC_MODEL+'|'+npc+'|'+d)%8)])),participation:.45+(rng(NPC_MODEL+'|'+npc+'|turnout')%40)/100}));
}
export function computeNpcBallots(raw,answer,seed=raw.id){
 if(typeof seed!=='string'||!seed||seed.length>100)throw Error('invalid seed');
 const input=normalizeInput(raw);
 if(input.kind!=='referendum')throw Error('not a referendum');
 const meaning=validateMeaning(input,answer);
 if(meaning.state!=='clear')throw Error('no reliable interpretation');
 if(!DIMS.some(d=>new Set(meaning.options.map(o=>o.effects[d])).size>1))throw Error('no distinguishable effects');
 const rows=profiles().map(({npc,weights,participation})=>{
  const vote=rng(seed+'|'+npc+'|participation')/2**32<participation;
  const ranked=meaning.options.map(o=>({id:o.id,score:DIMS.reduce((n,d)=>n+weights[d]*o.effects[d],0),tie:rng(seed+'|'+npc+'|'+o.id)}))
   .sort((a,b)=>b.score-a.score||b.tie-a.tie||(a.id<b.id?-1:1));
  return {npc,choice:vote&&ranked[0].score!==ranked[1].score?ranked[0].id:null};
 });
 return {model:NPC_MODEL,input,meaning,rows,seed};
}
export function result(pool,playerCounts,open){
 const opts=pool.input.options.map(x=>x.id);
 if(pool.rows.length!==REGISTRY.length||new Set(pool.rows.map(x=>x.npc)).size!==REGISTRY.length)throw Error('invalid NPC roll');
 const npcs=Object.fromEntries(opts.map(x=>[x,0]));
 for(const row of pool.rows){
  if(!REGISTRY.includes(row.npc)||row.choice!==null&&!Object.hasOwn(npcs,row.choice))throw Error('invalid NPC ballot');
  if(row.choice!==null)npcs[row.choice]++;
 }
 if(Object.keys(playerCounts).length!==opts.length||opts.some(x=>!Object.hasOwn(playerCounts,x)||!Number.isSafeInteger(playerCounts[x])||playerCounts[x]<0||playerCounts[x]>1000000000))throw Error('invalid player tally');
 if(open)return {status:'open',network:'game'};
 const players=opts.reduce((a,x)=>a+playerCounts[x],0),npc=opts.reduce((a,x)=>a+npcs[x],0);
 return {status:'closed',registeredNpc:REGISTRY.length,cast:{players,npc,combined:players+npc},options:opts.map(id=>({id,playerVotes:playerCounts[id],npcVotes:npcs[id],votes:playerCounts[id]+npcs[id]}))};
}
