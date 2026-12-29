// A shortened headway may change which station has priority for a
// connecting corridor even when the retimed line has no active transfer.
// Re-budget the whole city after such a dependency is discovered.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {planRailLinks} from '../rail-link.mjs';
import {terrain} from './survey.mjs';
import {serviceBudget} from './intervals.mjs';
import {lineWithInterval} from './frequency.mjs';

export function detectChanges(shard,ctx,rows){
  const before=planRailLinks(shard,ctx).links;
  const changed=items=>{
    const index=new Map(items.map(q=>[q.line,q]));
    const lines=shard.metro.lines.map(l=>index.has(l.id)?lineWithInterval(l,index.get(l.id)):l);
    return planRailLinks({...shard,metro:{...shard.metro,lines}},ctx).links;
  };
  if(same(before,changed(rows)))return [];
  const keep=[],blocked=[];
  for(const row of rows.toSorted((a,b)=>b.releasedKmH-a.releasedKmH||(a.line<b.line?-1:1))){
    const after=changed([...keep,row]);
    if(same(before,after)){keep.push(row);continue}
    const missing=before.filter(q=>!after.some(t=>same(q,t))),replacement=after.filter(q=>!before.some(t=>same(q,t)));
    blocked.push({district:row.district,line:row.line,missing,replacement});
  }
  return blocked;
}
export function preservingBudget(source,screen,locked){
  const ctx=terrain(),blocked=[],reviewed=new Set();
  for(;;){
    const budget=serviceBudget(source,screen,locked),prior=blocked.length;
    for(const [id,rows] of Map.groupBy(budget.selected.rows,r=>r.district)){
      const key=JSON.stringify(rows.map(q=>[q.line,q.headwayMs]));
      if(reviewed.has(key))continue;
      const changes=detectChanges(source.artifact.district(id),ctx(id),rows);
      for(const q of changes){
        assert(!locked.has(q.line));
        locked.add(q.line);blocked.push(q);
      }
      if(!changes.length)reviewed.add(key);
    }
    if(blocked.length===prior)return {...budget,blocked};
  }
}
