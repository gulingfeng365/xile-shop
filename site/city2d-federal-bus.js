// The public entrance survey, not generic corner signs. Both curbs are on
// the same off-carriageway side of their associated doors.
const W=[-1,0],N=[0,-1],E=[1,0],S=[0,1];
export const federalAvenueBus=Object.freeze({
 key:'federal-avenue-bus:01',surveyedEnvelope:true,name:'联邦大道 1 路',mode:'公交',color:'#245a85',
 stops:[
  {name:'总统府站',i:9393,j:11588,city:0,busCurb:{id:'stop-federal-palace',u:260,v:364,entrance:'road-965543380',entranceName:'总统府'}},
  {name:'喜乐西站公交站',i:9396,j:11592,city:0,busCurb:{id:'stop-federal-west',u:570,v:364,entrance:'rail-terminal',entranceName:'喜乐西站'}}
 ],
 bounds:{west:7888440,east:7896000,north:8341920,south:8347520},
 turns:[[[9392,11588,W,N],[9392,11587,N,E],[9398,11587,E,S],[9398,11592,S,W]],
  [[9392,11592,W,N],[9392,11587,N,E],[9398,11587,E,S],[9398,11588,S,W]]]
});
