import test from 'node:test';
import assert from 'node:assert/strict';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {createStreetNetwork} from '../site/city2d-rebuild-streets.js';
import {streetRect,streetX,streetY,lane,contains} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset} from '../site/city2d-grid.js';

// First four measured superblock envelopes from 东湖区散居组81 in
// development/map-versioning/rebuild/candidate/districts/YD-XL-XLC-DH.json
// at #1651. Build streets from the original network, not painted approximations.
const rows=[[9015,12565,2,2],[9015,12563,2,2],[9013,12565,2,2],[9013,12563,2,2]];
const blocks=rows.map(([i,j,nx,ny])=>({i,j,nx,ny,rect:streetRect(i,j,nx,ny)}));
export function probeFixture(construct=measuredTile){
  const net=createStreetNetwork({at:(x,y)=>blocks.find(b=>contains(b.rect,x,y)),around:()=>[]});
  const ground={lookup:(i,j)=>({changed:true,bounds:[i*840,streetTop(j),840,560+streetInset(j)]}),
    segment:(...args)=>net.segment(...args)};
  const out=[];
  for(let j=12562;j<=12568;j++)for(let i=9012;i<=9018;i++)
    out.push({i,j,tile:construct(ground,{around:()=>[]},i,j)});
  return out;
}
function reference({i,j,tile},axis,d){
  const probes=[-144,144].map(k=>[streetX(i)+k*(1-axis),streetY(j)+k*axis]);
  return probes.every(([x,y])=>tile.rebuild.segments.some(s=>{
    const [p,q]=s.points,h=p[1]===q[1];
    if(Number(!h)!==axis||s.restrictions.some(r=>r==='closed'||r==='no-drive'||r===(d>0?'reverse-only':'forward-only')))return false;
    return contains([p[0]-lane,p[1]-lane,q[0]-p[0]+2*lane,q[1]-p[1]+2*lane],x,y);
  }));
}
test('measured road arms agree with both surveyed probes in x/y, including merged-block interiors',()=>{
  const samples=probeFixture();let yes=0,no=0;
  for(const sample of samples)for(const a of [0,1])for(const d of [-1,1]){
    const actual=sample.tile.rebuild.through(a,d);
    assert.equal(actual,reference(sample,a,d));if(actual)yes++;else no++;
  }
  assert.ok(yes>0&&no>0);
});
test('cached arm geometry does not cache directional permissions, or leak between tiles',()=>{
  const samples=probeFixture(),s=samples.find(s=>s.tile.rebuild.through(0,1));
  const next=probeFixture().find(o=>o.i===s.i&&o.j===s.j);
  for(const value of ['forward-only','reverse-only','no-drive']){
    for(const r of s.tile.rebuild.segments)r.restrictions=[value];
    for(const a of [0,1])for(const d of [-1,1])assert.equal(s.tile.rebuild.through(a,d),reference(s,a,d));
    assert.equal(next.tile.rebuild.through(0,1),true);
  }
});
