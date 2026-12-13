// Isolated game-only study. No credentials, API, official weights or election writer.
export const levels=[
 {name:'联邦',seats:500,reserved:150,prefix:'F'},
 {name:'州',seats:250,reserved:100,prefix:'S'},
 {name:'市',seats:150,reserved:50,prefix:'C'},
 {name:'区',seats:50,reserved:20,prefix:'D'}
];
export function regions(district,rights=15){
 if(!Number.isInteger(district)||district<0||district>7||!Number.isInteger(rights)||rights<0||rights>15)throw Error('bad jurisdiction');
 return levels.flatMap(({prefix},i)=>rights&(1<<i)?[prefix+(district>>(3-i))]:[]);
}
export const jurisdictions=levels.flatMap(({prefix,seats,reserved,name},tier)=>
  Array.from({length:1<<tier},(_,region)=>({id:prefix+region,tier,region,seats,reserved,name:tier?name+(region+1):name})));
const valid=v=>Number.isSafeInteger(v)&&v>=0&&v<=1e12;
function quotients(votes,total){
 const awards=[0,0,0,0];
 let open=total,pending=0;
 while(open){
   const top=[];
   for(let i=0;i<4;i++){
    if(votes[i]===0)continue;
    const j=top[0];
    const diff=j===undefined?1:votes[i]*(1+awards[j])-votes[j]*(1+awards[i]);
    if(diff>0)top.length=0;
    if(diff>=0)top.push(i);
   }
   if(!top.length)break;
   if(top.length>open){pending=open;break}
   for(const i of top)awards[i]++;
   open-=top.length;
 }
 return {awards,pending};
}
// No silent defaults: only explicit scenario weights for synthetic fixtures.
// Equal support at the final boundary is left unresolved, not broken by ID.
export function apportion(scope,lists,counts,weight){
 if(!Number.isSafeInteger(weight)||weight<1||weight>1000)throw Error('explicit fixture ratio required');
 const {seats,reserved}=scope;
 if(!Number.isInteger(seats)||seats>500||!Number.isInteger(reserved)||reserved<0||seats<reserved)throw Error('bad seats');
 const ids=lists.flatMap(x=>x);
 if(lists.length!==5||ids.length!==new Set(ids).size)throw Error('duplicate nomination');
 const weighted=(get)=>{
  const n=get(counts.npc),p=get(counts.player_fixture);
  if(!valid(n)||!valid(p)||!valid(n+weight*p))throw Error('unsafe vote count');
  return n+weight*p;
 };
 const points=Array.from({length:4},(_,i)=>weighted(c=>c.party[i]));
 const {awards,pending}=quotients(points,seats-reserved);
 const filled=awards.map((s,i)=>lists[i].slice(0,s));
 const ranking=lists[4].map(cid=>[cid,weighted(c=>c.independent[cid]??0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 const independent=[];
 let unresolved=0;
 for(let i=0;i<ranking.length&&independent.length<reserved;){
  let j=i+1;while(j<ranking.length&&ranking[i][1]===ranking[j][1])j++;
  if(j-i>reserved-independent.length){unresolved=reserved-independent.length;break}
  for(;i<j;i++)independent.push(ranking[i][0]);
 }
 const ordinary=filled.flat(),vacant=seats-ordinary.length-independent.length;
 return {points,quota:awards,parties:filled.map(l=>l.length),independentSeats:independent.length,
   vacant,partyTies:pending,independentTies:unresolved,shortage:vacant-pending-unresolved,ordinary,independent};
}
export function tally(rows,registered){
 const init=registered=>({registered,cast:0,valid:0,invalid:0,party:[0,0,0,0],independent:Object.create(null)});
 const groups={npc:init(registered.npc),player_fixture:init(registered.player_fixture)};
 for(const row of rows){
  const g=groups[row.channel];
  if(!g)throw Error('no real accounts accepted');
  g.cast+=row.n;
  if(row.party===null&&row.independent===null)g.invalid+=row.n;
  else g.valid+=row.n;
  if(row.party!==null)g.party[row.party]+=row.n;
  if(row.independent!==null)g.independent[row.independent]=(g.independent[row.independent]||0)+row.n;
 }
 for(const c of Object.values(groups))if(c.registered<c.cast||c.valid+c.invalid!==c.cast)throw Error('inconsistent turnout');
 return groups;
}
