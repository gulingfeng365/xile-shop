// The station planner selects a catchment by block, before an optional
// retained street or station has been added. Return the measured-footway
// component number in ledger order. No service, station or ticket is created.
import {blockKey} from '../../../site/city2d-grid.js';
import {streetX,streetY,walkLine} from '../../../site/city2d-rebuild-block.js';
import {createStreetNetwork} from '../../../site/city2d-rebuild-streets.js';

const row=y=>{const j=Math.floor(y/720);return streetY(j)>y?j-1:j};

export function settlementComponents(shard,place) {
  const cells=new Map(),junctions=new Set();
  for(const p of shard.places)for(const [i,j,nx,ny] of p.blocks){
    const block={i,j,nx,ny,lots:[]};
    for(let y=j;y<=j+ny;y++)for(let x=i;x<=i+nx;x++){
      const key=blockKey(x,y);
      junctions.add(key);
      if(y===j+ny||x===i+nx)continue;
      if(cells.has(key))throw Error('overlapping blocks in settlement');
      cells.set(key,block);
    }
  }
  for(const [i,j,axis] of shard.metro?.links??[]){
    junctions.add(blockKey(i,j));junctions.add(blockKey(i+1-axis,j+axis));
  }
  // The block constructor reserves uninterrupted perimeter footways. A wall
  // clears a through line by >=48 units, a station shaft by >=30, both
  // exceeding the walker radius of 8. Use only those lines and crossings.
  // The complete audit separately sweeps every segment and actual doorstep.
  const network=createStreetNetwork({
    at:(x,y)=>cells.get(blockKey(Math.floor((x-420)/840),row(y))),
    around:()=>[],
    external:(i,j,axis)=>junctions.has(blockKey(i,j))&&junctions.has(blockKey(i+1-axis,j+axis)),
    cacheSize:4*junctions.size+64
  });
  const labels=new Map();
  let groups=0;
  return place.blocks.map(([i,j,nx,ny])=>{
    const b=cells.get(blockKey(i,j));
    if(b?.i!==i||b.j!==j||b.nx!==nx||b.ny!==ny)throw Error('unplaced block in '+place.id);
    const point=[streetX(i)+walkLine+96,streetY(j)+walkLine];
    const first=network.anchors(point)[0]?.node;
    if(!first)throw Error('unreachable block in '+place.id);
    if(labels.has(first.key))return labels.get(first.key);
    const component=groups++,work=[first];
    labels.set(first.key,component);
    for(let k=0;k<work.length;k++)for(const {node} of network.neighbours(work[k])){
      if(labels.has(node.key))continue;
      labels.set(node.key,component);work.push(node);
    }
    return component;
  });
}
