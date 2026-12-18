// A survey-bound university–federal district bus using existing roads.
// Independent curbs keep both Silver 1 and Federal 1 physical corridors clear.
import {originY,width} from './city2d-region.js';
const W=[-1,0],E=[1,0],N=[0,-1],S=[0,1];
export const campusFederalBus=Object.freeze({
 key:'campus-federal:02',name:'学苑联邦 2 路',mode:'公交',color:'#356194',
 stops:[
  {name:'大学路东站',i:9339,j:11593,city:0,busCurb:{id:'stop-campus-east',u:620,v:204,entrance:'plot-ginkgo-123',entranceName:'松庭公寓'}},
  {name:'总统府西北站',i:9391,j:11586,city:0,busCurb:{id:'stop-campus-federal-northwest',u:230,v:364,entrance:'road-965376740',entranceName:'喜乐大学'}}
 ],
 bounds:{west:9338*width,east:9394*width,north:originY(11584),south:originY(11595)},
 turns:[[[9339,11593,W,N],[9339,11585,N,E],[9392,11585,E,S],[9392,11586,S,W]],[[9385,11586,W,S],[9385,11593,S,W]]]
});

// The measured entrances are farther than the default adjacent-curb radius.
// Broaden only these two new verified stops, never the rest of the network.
export const campusFederalWalkLimit=(name,base)=>
 Math.max(base,name==='大学路东站'?1700:name==='总统府西北站'?4000:base);

// A surveyed registry entry is not an operating service. Keep the exact-name
// Finder hint separate from actual boarding rows; never start a survey here.
export function campusFederalFinderStatus(stop,readServices){
 if(!campusFederalBus.stops.some(p=>p.name===stop))return null;
 const operating=readServices().some(l=>l.line?.route===campusFederalBus.key&&l.line.mode==='公交'&&
   l.from!==l.to&&(l.from===stop||l.to===stop)&&
  campusFederalBus.stops.some(p=>p.name===l.from)&&campusFederalBus.stops.some(p=>p.name===l.to));
 return operating?null:'campus-unconfirmed';
}
