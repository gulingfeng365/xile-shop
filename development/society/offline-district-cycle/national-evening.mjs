// A schedule is a projection of a closed household ledger. It cannot
// create portions, turn a purchase into a second meal, or change wages.
// Indices are local to a single household, never civil identities.
export const eveningActivities=['preparing','dinner','homework','helping'];
export const lastCollection=place=>place.lastPickup??(place.visits?.length?place.visits.at(-1)[0]+60:0);

function choose(adults,avoid,turn){
 const candidates=adults.length>1?adults.filter(i=>i!==avoid):adults;
 return candidates[turn%candidates.length];
}

// All travel, including a co-purchase, must have finished. Shared food
// is pooled per settlement with no identified donor. A receiving home
// waits for the last local pickup so no one consumes a future delivery.
export function planEvening(day,first,members,sharedReady=0){
 const adults=[];
 let buyer=-1,ready=sharedReady,diners=0,portions=0;
 for(let i=0;i<members.length;i++){
  const m=members[i];
  ready=Math.max(ready,m.returnAt);
  if(!m.minor)adults.push(i);
  if(m.buyer)buyer=i;
  if(m.servings){diners++;portions+=m.servings}
 }
 if(!adults.length||!Number.isInteger(ready)||ready<0||ready>1440)return null;
 // Prefer an adult who did not shop, rotate the other tasks by day.
 const turn=first+day;
 const prep=Math.max(1080+5*(first%5),5*Math.ceil((ready+5)/5));
 const cook=diners?choose(adults,buyer,turn):-1;
 const meal=diners?prep+15:null;
 const study=adults.length<members.length?(diners?meal+25:prep):null;
 const helper=study?choose(adults,cook,turn+1):-1;
 const finish=study?study+20:diners?meal+25:0;
 if(finish>1440)return null;
 return {prep:diners?prep:null,cook,meal,study,helper,finish,diners,portions,children:members.length-adults.length};
}

export function eveningBlocks(plan,i,{minor,servings}){
 const blocks=[];
 if(i===plan.cook)blocks.push([plan.prep,plan.meal,'preparing','home']);
 if(servings)blocks.push([plan.meal,plan.meal+25,'dinner','home']);
 if(minor||i===plan.helper)blocks.push([plan.study,plan.study+20,minor?'homework':'helping','home']);
 return blocks;
}

// Closed v13–15 checkpoints rotate unassigned second portions within a
// household. A restaurant receipt fixes the actual recipients before
// any remaining portion is attributed to a meal at home. Never change a
// child's meal, anyone's fed/unfed status, or the household ledger.
export function tableServings(members,paid){
 const totals=[],spare=[],short=[];
 let seats=0;
 for(const {minor,lunch,total} of members){
  const seat=!(minor&&lunch),reserved=Number(!!lunch)+Number(seat);
  if(!Number.isInteger(total)||total<1||total>(minor?1:2))throw Error('meal-count');
  if(seat)seats++;
  if(total>reserved)spare.push(totals.length);
  if(total<reserved)short.push(totals.length);
  totals.push(total);
 }
 if(paid!==seats||short.length>spare.length)throw Error('meal-count');
 for(let j=0;j<short.length;j++){
  totals[spare[j]]--;
  totals[short[j]]++;
 }
 return totals;
}
