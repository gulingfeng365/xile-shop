// Exact candidate-only rectilinear display geometry. Shared component edges
// are retained; this is NOT an OGC union, cadastral parcel, or road topology.
import {metre} from '../../site/city2d-grid.js';
export const componentEvidenceStatus='candidate-owner-component-geometry';
export function candidateComponentPublicGeometry(g){
 if(g?.type!=='owner-rectilinear-components'||!Array.isArray(g.components)||!g.components.length||g.components.length>128||
    g.components.some(c=>!Array.isArray(c.rectangle)||c.rectangle.length!==4||!c.rectangle.every(Number.isFinite)||c.rectangle[2]<=0||c.rectangle[3]<=0))throw Error('Exact owner component geometry required');
 return {type:'MultiPolygon',frame:'world-units',coordinates:g.components.map(({rectangle:[x,y,w,h]})=>[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]])};
}
export function candidateComponentAreaM2(g){
 // Called only with the already validated shadow owner geometry; never infer
 // parcel/total floor space from this geometry-only, nonoverlap sum.
 candidateComponentPublicGeometry(g);
 return g.components.reduce((sum,c)=>sum+c.rectangle[2]*c.rectangle[3]/(metre*metre),0);
}
