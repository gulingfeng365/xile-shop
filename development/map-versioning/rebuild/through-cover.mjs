// A conservative tunnel envelope shared by new continuous tracks and
// underground stabling: floor count estimates the reserved foundation depth.
// The map has no geotechnical record of individual piles.
import {metre as m} from '../../../site/city2d-grid.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {foundationM} from './rail-yard-site.mjs';
export function railCover(shard){
  const view=openDistrict(shard,{cacheLimit:2048});
  return (paths)=>{
    let depth=0;
    for(const points of paths)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],r=3*m;
      const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dy)/(450*m));
      for(let j=0;j<n;j++){
        const x=a[0]+dx*j/n,y=a[1]+dy*j/n;
        const box=[Math.min(x,x+dx/n)-r,Math.min(y,y+dy/n)-r,Math.abs(dx/n)+2*r,Math.abs(dy/n)+2*r];
        for(const block of view.around(box))for(const lot of block.lots){
          const z=foundationM(lot.spec.levels)+6;
          if(z>depth&&clip(lot.rect,a,b,r))depth=z;
        }
      }
    }
    return depth;
  };
}
