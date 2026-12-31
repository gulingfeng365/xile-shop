// Try both append and insertion into an *existing* short or through line.
// Preserve every street mouth, its well and original platform order. The
// previous alignment alone does not establish clearance for the new one.
import assert from 'node:assert/strict';
import {dist} from '../station-scan.mjs';
import {alignment,surveyCorridor} from '../through-shape.mjs';
import {rules} from '../through-plan.mjs';

const forward=(a,b)=>a.id<b.id;
const distance=(p,q)=>dist(p.shaft,q.shaft);
const joined=s=>[s,...s.exits??[]];
const branch=l=>l.stations.length===2;
const trackLength=l=>l.lengthM+(l.returnLengthM??0);
const formations=(x,y)=>x.stations.some(p=>y.stations.some(q=>distance(p,q)<=rules.maxGapM+rules.concourseM));
const unaffected=l=>!l.undersea&&!l.stations.some(s=>s.transfers?.length||s.hub);

export function sources(area,screen){
  const allowed=l=>unaffected(l)&&!area.transfer.has(l.id)&&
    (branch(l)?!screen.index.get(l.id).protect.length:
      l.id.startsWith('xlr-through-')&&!area.shard.metro.crossTown?.includes(l.id));
  const all=[...area.lines.values()].filter(allowed);
  return {pairs:all.filter(branch),all};
}

// x inserts into y without reversing y. A secondary entrance may not
// disappear or acquire a third mouth. A current through line always keeps
// its primary platform id, including at newly extended termini.
export function* sequences(x,y){
  assert(branch(x)&&x!==y&&x.district===y.district);
  const seen=new Set(),n=y.stations.length;
  const a=new Set(x.stations);
  for(const [p,q] of [x.stations,x.stations.toReversed()]){
    for(let i=0;i<=n;i++)for(let j=i;j<=Math.min(n,i+4);j++){
      const order=[...y.stations.slice(0,i),p,...y.stations.slice(i,j),q,...y.stations.slice(j)];
      const choices=[];
      let ok=true;
      for(let k=0;k<order.length;){
        const u=order[k++],v=order[k];
        if(!v||a.has(u)===a.has(v)||distance(u,v)>=rules.minSpacingM){
          choices.push([joined(u)]);continue;
        }
        const d=distance(u,v);
        if(d<8||d>rules.concourseM||u.exits?.length||v.exits?.length){ok=false;break}
        const [source,old]=a.has(u)?[u,v]:[v,u];
        choices.push(branch(y)?[[old,source],[source,old]]:[[old,source]]);
        k++;
      }
      if(!ok||choices.length<3)continue;
      let routes=[[]];
      for(const options of choices)routes=routes.flatMap(list=>options.map(g=>[...list,g]));
      for(const groups of routes){
        const key=groups.map(g=>g.map(s=>s.id).join('+')).join('/');
        if(!seen.has(key)){seen.add(key);yield {groups,key}}
      }
    }
  }
}

export function sensible(groups,members){
  const index=new Map(groups.flatMap((g,i)=>g.map(s=>[s.id,i])));
  const prior=new Set();
  for(const line of members){
    const ranks=line.stations.map(s=>index.get(s.id));
    const sign=Math.sign(ranks.at(-1)-ranks[0]);
    for(let i=1;i<ranks.length;i++){
      const delta=sign*(ranks[i]-ranks[i-1]);
      if(!(delta>=1&&delta<=3))return false;
      for(let j=Math.min(ranks[i],ranks[i-1]);j<Math.max(ranks[i],ranks[i-1]);j++)prior.add(j);
    }
  }
  let length=0,extra=0;
  for(let i=1;i<groups.length;i++){
    const a=groups[i-1][0],b=groups[i][0];
    const d=distance(a,b);
    if(d<rules.retainedSpacingM)return false;
    if(d<rules.minSpacingM&&!members.some(l=>l.stations.includes(a)&&l.stations.includes(b)))return false;
    if(!prior.has(i-1)){
      if(d>rules.maxGapM)return false;
      extra+=d;
    }
    length+=d;
  }
  return length*rules.directness<=distance(groups[0][0],groups.at(-1)[0])&&
    extra<=members.reduce((n,l)=>n+l.lengthM,0)*.86;
}

export function* corridors(area,screen,options,stats){
  const {pairs,all}=sources(area,screen);
  const count=k=>stats[k]=1+(stats[k]??0);
  let survey;
  for(const x of pairs)for(const y of all){
    if(branch(y)&&!forward(x,y)||!formations(x,y))continue;
    const members=[x,y];
    count('near');
    const others=[...area.lines.values()].filter(l=>!members.includes(l));
    for(const {groups,key} of sequences(x,y)){
      count('orders');
      if(!sensible(groups,members))continue;
      count('alignment');
      const shape=alignment(groups);
      if(!shape)continue;
      count('curve');
      survey??=surveyCorridor(options.boundary,options.water,area.shard);
      const levels=survey(groups,shape,others);
      if(!levels)continue;
      count('clear');
      const priorM=trackLength(x)+trackLength(y);
      yield {members,groups,shape,levels,key,priorM};
    }
  }
}
