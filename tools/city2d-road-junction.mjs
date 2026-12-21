import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {streetTop,coreI,coreJ,national} from '../site/city2d-grid.js';
import {installation} from '../site/city2d-junction.js';
import {signalPhase} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {replayRoadLevel,createRoadClearance,roadVehicleFootprint,flows,junctionTraffic,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
if(!national)throw Error('Set CITY_NATIONAL=1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const footprint=v=>({...roadVehicleFootprint(v),kind:v.bus?'bus':'car',route:v.route,level:replayRoadLevel(w,v)});
const resumeGround=(from,to,body)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=w.at(x,y);
 return !tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(w,[body.halfLength,body.halfWidth],x,y,a)
});
const sample=(i,j)=>w.at(i*840+420,streetTop(j)+280);
export function run(i,j,fps=15,seconds=90,start=1800000000000,lag=0,debug=false,{halfWidth=780,halfHeight=690}={}){
 const tile=sample(i,j),n=installation(tile),tiles=[];
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)tiles.push(sample(i+u,j+v));
 const rules=new Map(tiles.map(t=>[t,{node:installation(t),mode:'自动'}]).filter(([,r])=>r.node?.signal));
 const visible=c=>Math.abs(c.x-n.x)<halfWidth&&Math.abs(c.y-n.y)<halfHeight;
 const widths=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 const q=junctionTraffic(),clear=createRoadClearance(),move=createAmbientMotion();
 let last=new Map(),stats={i,j,signal:n.signal,wide:!!tile.fourLane,fps,seconds,entry:0,red:0,busRed:0,insideSpawn:0,exit:0,lost:0,peak:0,stall:0,maxWait:0};
 for(let frame=0;frame<=fps*seconds;frame++){
  const time=start+1000*frame/fps,lights=signalPhase(time-lag);
  for(const rule of rules.values())rule.lights=lights;
  const traffic=tiles.flatMap(t=>flows(t,time,undefined,widths));
  const desired=clear(q(traffic,rules,time,w,visible),[],time,footprint,null,w,[]);
  const cars=move(desired,time,{world:w,footprint,resumeGround,isVisible:visible,canAdvance:ordinaryApproachGuard(rules)});
  const next=new Map(),line=[];
  for(const c of cars){
   const a=c.axis,d=c.d,u=a?'y':'x',v=a?'x':'y',b=footprint(c),p=last.get(c.route);
   const dist=(c[u]-n[u])*d,side=Math.abs(c[v]-n[v]),ext=a?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
   const front=dist+ext,back=dist-ext,bar=n.bars[a],inside=side<n.widths[a]+8&&front>-bar&&back<bar;
   const since=p&&Math.abs(p.dist-dist)<.01?p.since:time;
   next.set(c.route,{front,back,dist,inside,since});
   if(side>n.widths[a]+8||Math.abs(dist)>500)continue;
   if(p&&p.front<=-bar&&front>-bar){stats.entry++;if(n.signal&&lights[a]!==2)stats[c.bus?'busRed':'red']++}
   if(p&&p.back<bar&&back>=bar)stats.exit++;
   if(inside&&!p&&frame)stats.insideSpawn++;
   stats.maxWait=Math.max(stats.maxWait,Math.floor((time-since)/1000));
   if(inside){
    if(time-since>5000)stats.stall++;
    line.push([c.bus?'B':a?'V':'H',d,Math.round(dist),Math.floor((time-since)/1000)].join('/'))
   }
  }
  stats.peak=Math.max(stats.peak,line.length);
  for(const [key,p] of last)if(p.inside&&!next.has(key))stats.lost++;
  if(debug&&frame%(fps*5)===0)console.log(frame/fps,...line);
  last=next;
 }
 return stats
}
if(process.argv[1].endsWith('city2d-road-junction.mjs'))console.log(run(coreI+1,coreJ-1,+process.argv[2]||15,+process.argv[3]||90,undefined,+process.argv[4]||0,true))
