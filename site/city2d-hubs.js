import {wards} from './city2d-atlas.js';
import {towns} from './city2d-jobs.js';

// Terminals use previously vacant plots. Their entrances, route planner and
// arrivals resolve through the same coordinates, including negative rows.
export const terminals=[
 ['喜乐西站',59,-1,1,'高铁',0],['云埠东站',432,173,1,'高铁',1],['松泽湖站',209,83,3,'高铁',2],
 ['喜乐银杏机场',67,-34,1,'航空',0],['云埠海湾机场',367,127,1,'航空',1],['松泽林溪机场',182,49,1,'航空',2]
].map(([name,i,j,slot,mode,city])=>({name,i,j,slot,mode,city}));
const byBlock=new Map(terminals.map(t=>[t.i+','+t.j,t]));
export const terminalAt=(i,j)=>byBlock.get(i+','+j);
const metro=new Map(wards.map(w=>[w.i+','+w.j,w]));
const hubs=['喜乐市政厅','云埠码头','松泽湖畔'];
const colors=['#447b93','#9d543a','#466d61'];
export const connections=[];
for(let city=0;city<3;city++){
 const local=wards.filter(w=>w.city===city);
 const rail=terminals[city],airport=terminals[city+3];
 const connect=(name,path)=>connections.push({mode:'地铁',name,path,color:colors[city],seconds:3,railCity:city,city});
 // Five east-west and six north-south services. All use actual ward entrances.
 for(let r=0;r<5;r++)connect(towns[city]+'横线 '+(r+1),local.filter(w=>Math.floor(w.n/6)===r).map(w=>w.name));
 for(let col=0;col<6;col++)connect(towns[city]+'纵线 '+(col+1),local.filter(w=>w.n%6===col).map(w=>w.name));
 const near=station=>local.slice().sort((a,b)=>Math.hypot(a.i-station.i,a.j-station.j)-Math.hypot(b.i-station.i,b.j-station.j))[0].name;
 connect(towns[city]+'机场快线',[airport.name,near(airport),hubs[city],rail.name]);
 const name=near(rail);
 connections.push({mode:'公交',name:rail.name+'接驳',color:'#34775d',seconds:3,city,path:[rail.name,name]});
}
for(const [mode,start,color,seconds] of [['高铁',0,'#25658b',9],['航空',3,'#2a8491',12]]){
 for(const [a,b] of [[0,2],[2,1],[0,1]])connections.push({mode,name:(mode==='高铁'?'G':'XL')+(100+a*10+b),
  path:[terminals[start+a].name,terminals[start+b].name],color,seconds})
}
export function stationDoors(tile,i,j){
 const terminal=terminalAt(i,j);
 if(terminal){
  tile.terminal=terminal;
  tile.lots[terminal.slot].terminal=terminal.mode;
  const entrance=tile.stops['metro-'+tile.key];
  entrance[3]=terminal.mode==='航空'?'进入航站楼':'进入高铁候车厅';
  return
 }
 const district=metro.get(i+','+j);
 if(!district)return;
 const v=tile.avenue?228:tile.dy+228;
 const u=[640,680,562,741,106,156,204].find(x=>!tile.boxes.some(([a,b,w,h])=>x>=a-10&&x<=a+w+10&&v>=b-10&&v<=b+h+10));
 if(u==null)throw new Error('Missing station forecourt '+district.name);
 const x=tile.x+u,y=tile.y+v;
 tile.subway=district;
 tile.stops['metro-'+tile.key]=[x,y,district.name+'地铁站','进站乘地铁',[x-42,y-37,84,35]]
}
