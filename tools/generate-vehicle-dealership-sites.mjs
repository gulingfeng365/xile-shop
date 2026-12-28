import {writeFileSync} from 'node:fs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,originY} from '../site/city2d-region.js';
import {address,towns} from '../site/city2d-jobs.js';
import {byDoor} from '../site/city2d-development.js';
const world=expand(region(simulate(0)),0,()=>{}), rows=[];
for(let city=0;city<towns.length;city++){
 const a=address(city,8),c=[];
 outer:for(let r=1;r<=30;r++)for(let j=a.j-r;j<=a.j+r;j++)for(let i=a.i-r;i<=a.i+r;i++){
  if(Math.max(Math.abs(i-a.i),Math.abs(j-a.j))!==r)continue;
  const t=world.at(i*840+400,originY(j)+350);
  if(!t||!t.key||t.rural||t.water||t.terminal||t.network?.spine||t.roadWorks||t.avenue||t.harbor||t.lake||t.portBasin)continue;
  for(let slot=0;slot<t.lots.length;slot++){
   const l=t.lots[slot];
   if(l.plotId?.startsWith('road-')&&!l.use&&!l.name&&!l.site&&l.terrain==='urban'&&l.city===city&&l.footprint>=160&&!byDoor.has(l.plotId)){
    c.push([city,i,j,slot,l.plotId]);if(c.length===8)break outer;
   }
  }
 }
 rows.push(...c);
}
writeFileSync(process.argv[2],JSON.stringify(rows));
// This survey must run against the unmodified baseline (before the storefront
// hook). Selection uses the same actual final map route and collision test,
// never a nearest coordinate or a property-owner inference.
