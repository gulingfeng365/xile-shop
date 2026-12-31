// Short connections between otherwise isolated parts of one settlement.
// Existing roads, galleries and metro approaches are resolved upstream.
// Keep all building foundations, numbered bays, shafts and street space.
import {isDeepStrictEqual as same} from 'node:util';
import {metre as m} from '../../../site/city2d-grid.js';
import {openDistrict,sideLift} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {passageGeometry,isPassage} from '../../../site/city2d-rebuild-passage.js';
import {clearance} from './regional-clearance.mjs';
import {choices} from './regional-sites.mjs';
import {recordIndex,reserveBranch,walkBoth} from './regional.mjs';
import {touches} from './land.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const needs=shard=>shard.footways?.transfers.filter(q=>q.reason==='no-safe-street')??[];
const slot=e=>e.shaft.join(',');
export function passageSites(shard,input){
  const view=openDistrict(shard),ground=streetGround(view),lines=shard.metro?.lines??[];
  const protection=clearance(input.boundary,lines),names=new Map(shard.places.map(p=>[p.id,p.name]));
  const used=new Set(lines.flatMap(l=>l.stations.flatMap(s=>[s,...s.exits??[]].map(slot))));
  const next=new Map();
  function title(q){
    const index=(next.get(q.settlement)??0)+1;
    next.set(q.settlement,index);
    const name=names.get(q.settlement)+'人行地道'+index;
    const id='xlp-'+q.from+'-'+q.to;
    const [x,y]=q.start,[u,v]=q.end;
    const side=Math.abs(x-u)>Math.abs(y-v)?(x<u?'西东':'东西'):(y<v?'北南':'南北');
    return [0,1].map(i=>({name,label:name+side[i]+'口',id:id+(i?'-b':'-a')}));
  }
  function available(a,b){
    if(!protection.allowTube(a,b))return false;
    const [x,y]=a,[u,v]=b,r=m*2.5;
    const blocks=view.around([Math.min(x,u)-r,Math.min(y,v)-r,Math.abs(u-x)+2*r,Math.abs(v-y)+2*r]);
    return blocks.every(block=>block.lots.every(({rect:[l,t,w,h]})=>!touches(a,b,l-r,t-r,l+w+r,t+h+r)));
  }
  function reserve(p){
    for(const e of p.ends){check(!used.has(slot(e)),'duplicate passage shaft');used.add(slot(e))}
    protection.reserveTube(p.ends[0].shaft,p.ends[1].shaft);
  }
  return {view,ground,used,title,available,reserve};
}
const make=(shard,q,ends,name)=>passageGeometry({district:shard.district,
  settlement:q.settlement,name,from:q.from,to:q.to,ends});

export function planPassages({shard,summary},input){
  const links=needs(shard);
  if(!links.length)return;
  check(!shard.passages,'passages already assigned');
  const {view,ground,used,title,available,reserve}=passageSites(shard,input);
  const index=recordIndex(shard);
  shard.passages=[];
  for(const q of links){
    const names=title(q);
    const all=[q.from,q.to].map((id,k)=>choices(view,ground,used,view.locate(id),names[k].id,names[k].label,300));
    const candidates=[[],[]];
    let best=null;
    function consider(a,b){
      const sum=a.walk+b.walk;
      if(sum>=Math.min(800,best?.total??Infinity))return;
      const p=make(shard,q,[a.lift,b.lift],names[0].name);
      const total=sum+p.distanceM;
      if(total>800||best&&total>=best.total||!available(a.lift.shaft,b.lift.shaft))return;
      best={a,b,p,total};
    }
    // Prefer short surface approaches and short tunnels together. Expand
    // the search for awkward sites, including end blocks with one door.
    for(let n=0;n<64;n++){
      const pair=all.map(g=>g.next().value);
      for(const [k,site] of pair.entries()){
        if(!site)continue;
        candidates[k].push(site);
        for(const other of candidates[1-k])k?consider(other,site):consider(site,other);
      }
      if(!pair.some(Boolean)||n>=7&&best)break;
    }
    check(best,'unserved passage '+q.from+' → '+q.to);
    for(const s of [best.a,best.b])reserveBranch(shard,view,index,s.lot,s.lift);
    reserve(best.p);
    shard.passages.push(best.p);
  }
  Object.assign(summary.streets,auditPassages(shard,input));
}

export function auditPassages(shard,input,fixtures){
  const links=needs(shard);
  if(!links.length){
    check(!shard.passages,'unreported passage');return {};
  }
  check(shard.passages?.length===links.length,'missing pedestrian passage');
  const {view,ground,title,available,reserve}=passageSites(shard,input);
  let passageM=0;
  for(const [k,q] of links.entries()){
    const p=shard.passages[k],names=title(q);
    let walk=p.distanceM;
    const ends=[q.from,q.to].map((door,i)=>{
      const home=view.locate(door),lot=view.locate(p.ends[i].plotId),block=lot&&view.at(...lot.point);
      check(home?.settlementId===q.settlement&&lot?.settlementId===q.settlement&&block,'misplaced underpass');
      const e=sideLift(block,lot,names[i].id,names[i].label);
      check(block.stations?.some(s=>same(s,e))&&isPassage(e.id)&&(!fixtures||
        same(fixtures.get(e.id),e)&&fixtures.delete(e.id)),'missing or misaligned pedestrian lift');
      const d=walkBoth(ground,home.point,e.point,300);
      check(d!=null,'unreachable pedestrian lift');
      walk+=d;return e;
    });
    check(walk<=800&&same(p,make(shard,q,ends,names[0].name))&&available(ends[0].shaft,ends[1].shaft),
      'invalid underpass clearance or duration '+p.id);
    reserve(p);passageM+=p.distanceM;
  }
  return {passages:links.length,passageLifts:2*links.length,passageM};
}
