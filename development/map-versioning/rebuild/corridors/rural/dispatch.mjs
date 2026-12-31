// Assemble duties only from the two surveyed tables. One row per original
// route. Pairing is local, but physical conflict domains span district edges.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {junction} from '../rural-roads.mjs';
import {approved} from '../evidence.mjs';
import {plan,pool,assemble,dispatch} from './schedule.mjs';
import {intersectionPlan,reserveOwners,pathLimits} from './conflicts.mjs';
import {ruralReplacements} from './replacement.mjs';
import {stagger} from './retime.mjs';

const districts=JSON.parse(readFileSync(new URL('../../../../../design/world/regions.json',import.meta.url)));
const districtName=new Map(districts.filter(q=>q.tier==='district').map(q=>[q.id,q.name]));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sorted=(a,b)=>b.rows.length-a.rows.length||compare(a.rows[0].line,b.rows[0].line);
const union=(q,f)=>new Set(q.flatMap(f));

export function plans(source,survey,connections,minutes,exclude=new Set()){
  const {a,rows}=source,retained=new Map(),offers=[],names=new Map(),gates=new Map();
  assert.deepEqual(survey.pin,approved);assert.deepEqual(connections.pin,approved);
  assert.equal(rows.length,survey.rows.length);
  const eligible=[];
  for(const [i,row] of rows.entries()){
    const run=survey.rows[i];
    assert(run.line===row.line&&run.district===row.district);
    const reason=exclude.has(row.line)?'explicit-hold':row.protect.length?'existing-dependency':run.reason;
    if(reason){retained.set(row.line,reason);continue}
    assert(run.stops.every((s,n)=>row.stops[n].id===s.anchorId&&
      s.anchor.every((v,k)=>v===row.stops[n].point[k])));
    eligible.push({...row,stops:run.stops,legs:run.legs,fleet:run.fleet,trains:row.fleet});
  }
  const byLine=new Map(eligible.map(r=>[r.line,r]));
  const candidates=connections.rows.filter(q=>q.legs&&q.lines.every(id=>byLine.has(id)));
  for(const e of candidates){
    for(let i=0;i<2;i++){
      const row=byLine.get(e.lines[i]);
      assert(row.district===e.district&&row.stops[e.ends[i]].anchorId===e.anchors[i]);
      assert(row.fleet==='v-port'||row.fleet==='v-taxibus');
    }
  }
  const links=Map.groupBy(candidates,q=>q.district);
  for(const [id,list] of Map.groupBy(eligible,q=>q.district)){
    const raw=a.district(id);
    for(const line of raw.metro.lines)for(const s of line.stations)gates.set(s.id,s.name);
    let index=0;
    for(const l of rows.filter(q=>q.district===id))names.set(l.line,districtName.get(id)+'乡'+(++index)+'路');
    for(const group of pool(list,links.get(id)??[],minutes))offers.push(group);
  }
  return {offers,retained,eligible,names,gates};
}

// Perimeter of the raw chain is a conservative bound on every tangent,
// arc and parking sweep, even if the junction's two lanes turn away from
// the centre. Use this partition purely to bound memory, never to skip a
// possible cross-district encounter.
function range(group){
  const points=[...group.rows.flatMap(q=>q.stops.map(s=>s.axisPoint)),
    ...[...group.rows,...group.links].flatMap(q=>q.legs.flatMap(l=>l.turns.map(t=>junction(t[0]))))];
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  return {left:Math.min(...x)-500,right:Math.max(...x)+500,top:Math.min(...y)-500,bottom:Math.max(...y)+500};
}
function components(offers){
  const out=offers.map(q=>({...range(q),q})).sort((a,b)=>a.left-b.left||a.top-b.top);
  function root(a){
    if(!a.parent)return a;
    return a.parent=root(a.parent);
  }
  for(let i=0;i<out.length;i++){
    const a=out[i];
    for(let j=i+1;j<out.length&&out[j].left<=a.right;j++){
      const b=out[j];
      if(b.top>a.bottom||a.top>b.bottom)continue;
      const p=root(a),q=root(b);
      if(p!==q)q.parent=p;
    }
  }
  return [...Map.groupBy(out,root).values()];
}

export async function dispatchAll(input,minutes,progress=()=>{},{balance=false}={}){
  const staggered=[];
  const {offers,retained,names,gates}=input;
  const reservations=reserveOwners(),groups=[],failed=[],split=[],stats={blocks:0,pairs:0};
  function within(bound,group){
    const b=pathLimits(group);
    assert(b.left>=bound.left&&b.right<=bound.right&&b.top>=bound.top&&b.bottom<=bound.bottom);
  }
  for(const component of components(offers)){
    const order=component.sort((a,b)=>sorted(a.q,b.q));
    const manager=intersectionPlan(reservations);
    for(const entry of order){
      const {q}=entry;
      const line=q.rows.map(q=>q.line).sort(compare)[0];
      let draft=assemble(q,names.get(line),id=>gates.get(id));
      within(entry,draft);
      let candidate=manager.find(draft);
      if(balance&&candidate.reason==='own-traffic'&&q.rows.length===1){
        const shift=stagger(draft,q,minutes,manager);
        if(shift){
          staggered.push({line,before:draft.calls.map(c=>c.travel),after:shift.draft.calls.map(c=>c.travel)});
          draft=shift.draft;candidate=shift.candidate;
        }
      }
      if(candidate.reason){
        if(q.rows.length>1){
          split.push({members:q.rows.map(r=>r.line),reason:candidate.reason});
          for(const r of q.rows)order.push({...entry,q:plan([r],[],minutes)});
        }else{
          retained.set(line,candidate.reason);failed.push({line,...candidate});
        }
        continue;
      }
      const group=await dispatch(draft,candidate.phaseMs);
      if(order.length>1)manager.commit(group);
      groups.push(group);
    }
    const t=manager.stats();
    stats.blocks+=t.blocks;stats.pairs+=t.pairs;
    progress(groups.length,retained.size);
  }
  const ids=union(groups,q=>ruralReplacements(q).map(l=>l.lineId));
  assert.equal(ids.size+retained.size,3526);
  assert([...ids].every(id=>!retained.has(id)));
  return {groups,retained,failed,split,stats,staggered};
}
