import {rail,section} from '../site/city2d-corridors.js';

// Offline #29 geometry candidate. Not imported by the game. If a product
// version is approved, extract corridorFlow's height/tangent calculation
// once on its owning branch; do not maintain a second production formula.
export function arterialEdgeLane(tile,from,to){
 const q=tile?.avenue;
 if(!q?.tram||![-1,1].includes(q.edge)||tile.lake||tile.network?.tunnel||tile.network?.ramp||
    from?.axis!==0||to?.axis!==0||from.bus||to.bus||
    !/^a[0-9]+\/-?[0-9]+\/[0-2]\/(-1|1)$/.test(from.route)||
    from.route!==to.route||
    (from.d!==1&&from.d!==-1)||from.d!==to.d||
    !Number.isInteger(from.lane)||from.lane!==to.lane||
    ![from.x,from.y,from.angle,to.x,to.y,to.angle,tile.x,tile.y].every(Number.isFinite))return null;
 const [routeRow,,routeLane,routeDirection]=from.route.slice(1).split('/').map(Number);
 if(routeRow!==q.j||routeLane!==from.lane||routeDirection!==from.d)return null;
 const {d,lane:k}=from,offset=[rail.inner,rail.outer][k];
 if(!Number.isFinite(offset)||from.offset!==offset||to.offset!==offset)return null;
 const a=from.x-tile.x,b=to.x-tile.x;
 if(a<0||a>=840||b<0||b>=840||d*(b-a)<=0)return null;
 const mix=x=>section(q,x).mix;
 if(mix(a)===1&&mix(b)===1||k>0&&Math.min(mix(a),mix(b))<.55)return null;
 const y=x=>{
  const {mid,mix}=section(q,x);
  return tile.y+mid+d*(36+(offset-36)*mix)
 };
 const ef=from.y-y(a),et=to.y-y(b);
 if(Math.max(Math.abs(ef),Math.abs(et))>2)return null;
 const base=x=>(d===1?0:Math.PI)+Math.atan((y(x+2)-y(x-2))/4);
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const yf=wrap(from.angle-base(a)),yt=wrap(to.angle-base(b));
 if(Math.max(Math.abs(yf),Math.abs(yt))>.12)return null;
 return f=>{
  if(!Number.isFinite(f)||f<0||f>1)return null;
  if(f===0)return {x:from.x,y:from.y,angle:from.angle};
  if(f===1)return {x:to.x,y:to.y,angle:to.angle};
  const x=a+(b-a)*f;
  return {x:tile.x+x,y:y(x)+(ef*(1-f)+et*f),angle:base(x)+yf*(1-f)+yt*f}
 }
}
