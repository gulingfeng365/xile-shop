// Optional national expansion. Reuse G102, G101 and their reverse tracks.
export const spines=[
 {forward:'G901',reverse:'G902',cities:[0,2,1,3,4,5,6,7,8,9]},
 {forward:'G903',reverse:'G904',cities:[50,49,13,12,2,0,1,23,22,24,29,30]},
 {forward:'G905',reverse:'G906',cities:[6,10,18,21,2,0,4,43,42,45]}
];
export function extendRailNetwork(connections,terminalFor){
 let id=200;
 for(const {cities} of spines.slice(1)){
  const stops=cities.map(i=>terminalFor(i,'高铁').name);
  for(let i=1;i<stops.length;i++){
   const path=stops.slice(i-1,i+1);
   if(connections.some(l=>l.mode==='高铁'&&path.every(n=>l.path.includes(n))))continue;
   connections.push({mode:'高铁',name:'G'+(++id),path,color:'#236490',seconds:null});
  }
 }
}
