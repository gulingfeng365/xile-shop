// Computes a game's administrator-configured outcome. All quantities refer
// to fictional game contests. This never rewrites a player ballot or receipt.
// Call with the signed frozen list including all zero-vote options.
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const proof=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=96;
const sum=values=>values.reduce((a,b)=>a+BigInt(b),0n);
const points=n=>natural(n)&&n<=10000;
const forms=Object.freeze({referendum:['option'],presidential:['candidate'],parliamentary:['party','independent']});
function largestRemainder(weights,target){
 const n=BigInt(target), splits=weights.map((weight,i)=>{
  const exact=n*BigInt(weight);
  return {i,cnt:exact/10000n,rem:exact%10000n};
 });
 let left=n-splits.reduce((a,b)=>a+b.cnt,0n);
 const ordered=[...splits].sort((a,b)=>a.rem===b.rem?a.i-b.i:a.rem>b.rem?-1:1);
 for(const item of ordered){if(left===0n)break;item.cnt++;left--;}
 return splits.map(s=>Number(s.cnt));
}
export function officialGameResultTarget({kind,ballotDigest,registered,npcEligible,playersCast,lanes,target}={}){
 const legal=forms[kind];
 if(!legal||!proof(ballotDigest)||!natural(registered)||!natural(npcEligible)||npcEligible>registered||
  !natural(playersCast)||playersCast>registered-npcEligible||!target||!points(target.turnoutBasisPoints)||
  target.ballotDigest!==ballotDigest||!Array.isArray(lanes)||!lanes.length||lanes.length>legal.length||
  !Array.isArray(target.lanes)||target.lanes.length!==lanes.length)throw Error('invalid-frozen-game-result-policy');
 const cast=Number((BigInt(registered)*BigInt(target.turnoutBasisPoints)+5000n)/10000n);
 if(cast<playersCast||cast-playersCast>npcEligible)throw Error('result-outside-eligible-roster');
 const seen=new Set();
 const outcomes=lanes.map(l=>{
  if(!legal.includes(l?.lane)||seen.has(l.lane)||!Array.isArray(l.choices)||!l.choices.length||l.choices.length>500||
    !natural(l.playersAbstained)||l.playersAbstained>playersCast)throw Error('invalid-frozen-result-lane');
  seen.add(l.lane);
  const options=[...l.choices].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const t=target.lanes.filter(q=>q?.lane===l.lane);
  if(t.length!==1||!Array.isArray(t[0].choices)||t[0].choices.length!==options.length+1)throw Error('result-lane-mismatch');
  const targets=new Map();
  for(const pick of t[0].choices){
   if(!pick||!(pick.id===null||validId(pick.id))||targets.has(pick.id))throw Error('result-choice-mismatch');
   targets.set(pick.id,pick);
  }
  if(options.some(p=>!validId(p.id)||!natural(p.playerVotes)||!targets.has(p.id))||
   !targets.has(null)||new Set(options.map(p=>p.id)).size!==options.length||
   sum([...options.map(p=>p.playerVotes),l.playersAbstained])!==BigInt(playersCast))throw Error('invalid-frozen-player-tally');
  const all=[...options,{id:null,playerVotes:l.playersAbstained}];
  const pointsMode=all.every(p=>points(targets.get(p.id).basisPoints)&&targets.get(p.id).votes===undefined);
  const countMode=all.every(p=>natural(targets.get(p.id).votes)&&targets.get(p.id).basisPoints===undefined);
  if(!pointsMode&&!countMode)throw Error('mixed-result-units');
  const specs=all.map(p=>pointsMode?targets.get(p.id).basisPoints:targets.get(p.id).votes);
  if(sum(specs)!==BigInt(pointsMode?10000:cast))throw Error('result-does-not-match-turnout');
  const counts=pointsMode?largestRemainder(specs,cast):specs;
  if(counts.some((n,i)=>n<all[i].playerVotes))throw Error('result-would-overwrite-player-votes');
  return {lane:l.lane,options:all.map((p,i)=>({id:p.id,votes:counts[i],playerVotes:p.playerVotes,configuredNpcVotes:counts[i]-p.playerVotes}))};
 });
 return {kind,ballotDigest,registered,cast,playersCast,configuredNpcCast:cast-playersCast,outcomes};
}
