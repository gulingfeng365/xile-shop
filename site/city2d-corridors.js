// One cross-section shared by vehicle centres, ballast, boarding and collision.
export const rail=Object.freeze({mid:399,offset:50,platform:86,inner:117,outer:159,half:180,clear:96});
export const railY=d=>rail.mid+rail.offset*d;
export const laneOffset=(tram,mix)=>20+mix*((tram?rail.inner:72)-20);
// The selected rows avoid the original road, residential lease entrances and
// business frontage reservations. Every line is a contiguous strip of blocks.
const plans=[
 [60,3,-10,'杏林大道','文昌快速路','喜乐市政厅','杏林广场 南书馆 学府东门 白塔巷 清河西岸 柳荫里 东城体育场 喜乐东站'],
 [360,171,162,'海港大道','临海货运路','云埠码头','海港会展中心 海关街 白沙湾 红仓库 铁路公园 灯塔路 客轮码头 云埠总站'],
 [175,78,94,'松溪大道','环湖公路','松泽湖畔','松溪花园 茶市口 林业大学 白鹭洲 水杉公园 牧场路 山麓村 松泽温泉']
];
export const railways=[],avenues=[],stations=[];
for(const [city,[left,j,fast,road,express,hub,locations]] of plans.entries()){
 const names=locations.split(' ');
 const line=names.map((name,n)=>({name,city,i:left+4+9*n,j,index:n,rail:true,road}));
 stations.push(...line);
 const avenue={city,left,j,road,stops:line,tram:true};
 const bypass={city,left,j:fast,road:express,stops:[],tram:false};
 avenues.push(avenue,bypass);
 railways.push({mode:'有轨电车',name:['杏林 T1','海港 T2','松溪 T3'][city],path:names,color:['#bd5236','#176f77','#468052'][city],seconds:4,railCity:city},
   {mode:'地铁',name:['喜乐 3 号线','云埠 1 号线','松泽 1 号线'][city],path:[hub,names[0],names[3],names[5],names[7]],color:['#447b93','#9d543a','#466d61'][city],seconds:3,railCity:city})
}
export function corridor(i,j){
 const route=avenues.find(q=>j===q.j&&i>=q.left&&i<q.left+72);
 if(!route)return null;
 const n=i-route.left;
 return {...route,n,station:route.stops.find(s=>s.i===i),bridge:n>0&&n<71&&(route.tram?n%3===1:n%2===0),edge:n===0?-1:n===71?1:0}
}
export function shapeAvenue(tile,i,j,road){
 const {station,tram,bridge}=road;
 tile.avenue=road;tile.area=road.road;
 tile.trees=[];tile.boxes=[];delete tile.water;
 const add=(id,u,v,name,action,box)=>{
  tile.stops[id]=[u+tile.x,v+tile.y,name,action,[tile.x+box[0],tile.y+box[1],box[2],box[3]]]
 };
 for(const k of Object.keys(tile.stops))delete tile.stops[k];
 for(const [n,lot] of tile.lots.entries()){
  lot.u=n%2?636:174;lot.v=tram?(n<2?154:686):(n<2?182:673);
  lot.h=Math.min(lot.h,n<2?136:68);
  const {u,v,w,h}=lot;
  if(lot.use){
   // The south-side parcel ends before the footbridge landing. Use
   // that footprint for both the solid wall and the rotating camera.
   if(tram&&n>=2)lot.footprint=70;
   const depth=lot.footprint??h+40;
   const box=[u-w/2-9,v-depth,w+18,depth+7];
   tile.boxes.push(box);
   add(lot.plotId,u,v+30,lot.name,'进入'+lot.name,box)
  }
  for(const side of [-1,1]){
   const x=u+side*148,y=v-42;
   tile.trees.push([x,y,(n+side+1)%3]);tile.boxes.push([x-11,y-12,22,16])
  }
 }
 const id=tile.key;
 const shift=tram?36:0;
 add('stop'+id,308,240-shift,station?.name||'公交站','选择线路',[270,182-shift,73,45]);
 if(bridge){
  add('skyN-'+id,82,tram?201:229,'天桥北梯','过天桥到南侧',[64,tram?127:155,171,89]);
  add('skyS-'+id,82,tram?597:550,'天桥南梯','过天桥到北侧',[64,tram?529:482,171,89])
 }
 if(station){
  add('tram-'+id,562,201,'有轨电车','在'+station.name+'乘电车',[530,141,62,59]);
  if([0,3,5,7].includes(station.index))
   add('metro-'+id,747,197,'地铁入口','进入'+station.name+'地铁站',[696,130,107,59])
 }
}
// Progressive tapers make the arterial join its two-lane continuation.
export function section(road,u){
 const t=road.edge?Math.max(0,Math.min(1,(road.edge<0?u:840-u)/295)):1;
 const f=t*t*(3-2*t);
 return {mid:440-41*f,half:45+(road.tram?rail.half-45:95)*f,mix:f}
}
export function railClock(t,dir=1){
 const phase=((t/1000+(dir<0?7:0))%16+16)%16;
 return {phase,waiting:phase<4,next:phase<4?0:Math.ceil(16-phase)}
}
