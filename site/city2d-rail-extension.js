// Preliminary geometry for the optional corridors. A short viaduct
// sits wholly on the longest surveyed open span, outside both portals.
// As with the original curves, the lateral controls are in kilometres.
import {surveyedCuts} from './city2d-rail-survey.js';
import {pixelsPerKm as km} from './city2d-grid.js';
export function extensionPlan(name){
 const cuts=surveyedCuts[name];
 if(!cuts)return null;
 const spans=cuts.slice(1).map(([end],i)=>[cuts[i][1],end]);
 const [a,b]=spans.reduce((best,q)=>q[1]-q[0]>best[1]-best[0]?q:best);
 if(b-a<3*km)throw Error('Insufficient viaduct clearance '+name);
 const mid=(a+b)/(2*km);
 return [[0,.28,-.12,.16,0],[[mid-1,mid+1,name+' 区间高架']]];
}
