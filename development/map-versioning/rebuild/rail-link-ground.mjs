// All pedestrian galleries use the same 2.5 m plan envelope as the 6 m
// underpasses. At 12 m depth reserve 3 m for the pedestrian structure and
// a further 2 m below the foundation estimate used by the depot survey.
import {metre as m} from '../../../site/city2d-grid.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {foundationM} from './rail-yard-site.mjs';
import {near,clash} from './regional-clearance.mjs';

export const galleryMargin=2.5*m;
const levelM=12,roofM=3,coverM=2;

export function galleryFoundations(view,a,b,extraM=0){
  const [x,y]=a,[u,v]=b,r=galleryMargin+extraM*m;
  const bounds=[Math.min(x,u)-r,Math.min(y,v)-r,Math.abs(u-x)+r*2,Math.abs(v-y)+r*2];
  const obstacles=[];
  for(const block of view.around(bounds))for(const lot of block.lots){
    if(foundationM(lot.spec.levels)+coverM+roofM>levelM)obstacles.push(lot.rect);
  }
  return obstacles;
}

// Call together with the railway survey for all active and future lines.
// Pedestrian passage shafts are surveyed independently from train shafts.
export function galleryClear(view,a,b){
  if(galleryFoundations(view,a,b).some(r=>clip(r,a,b,galleryMargin)))return false;
  for(const passage of view.passages??[]){
    if(passage.ends.some(e=>near(e.shaft,a,b,7*m)))return false;
    if(Math.abs(passage.depthM-levelM)>=6)continue;
    const path=passage.path.slice(1,-1);
    if(path.some((p,i)=>i&&clash(a,b,path[i-1],p,8*m)))return false;
  }
  return true;
}
