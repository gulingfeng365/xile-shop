import {placeBlock} from './city2d-grid.js';
import {expansion} from './city2d-cities.js';
import {localLane,national} from './city2d-grid.js';
import {rail,express} from './city2d-corridors.js';
// Urban north–south collectors run from one edge of each planning area to
// the other. Their end tapers still meet a two-lane country road at x=420.
export const spines=[
 [[68,92,119],-30,'学林路 中央大道 文昌东路'],
 [[368,393,419],130,'西港路 船坞大道 临港路'],
 [[184,208,236],52,'茶山路 湖心大道 松泉路']
,...expansion.map(({left,top,prefix,columns})=>[columns.map(x=>left+x),top,prefix.split(' ').slice(0,columns.length).map(s=>s+'路').join(' ')])
].flatMap(([columns,top,names],city)=>columns.map((i,n)=>({i:city<3?placeBlock(city,i,top)[0]:i,top:city<3?placeBlock(city,i,top)[1]:top,city,name:names.split(' ')[n],index:n})));
spines.forEach((s,n)=>s.number=n+1);
const byColumn=new Map();
for(const s of spines){
 if(!byColumn.has(s.i))byColumn.set(s.i,[]);
 byColumn.get(s.i).push(s)
}
const collectorIndex=new Map();
for(const [city,i,top,end,kind] of [[0,9413,11597,11622,0],[0,9420,11597,11622,1],[0,9426,11597,11622,2],[0,9433,11597,11622,3],[2,8314,10858,10883,0],[2,8320,10858,10883,1],[2,8326,10858,10883,2],[2,8333,10858,10883,3],[3,7918,12716,12744,0],[3,7924,12716,12744,1],[3,7932,12716,12744,2],[3,7940,12716,12744,3],[5,11337,12514,12541,0],[5,11343,12514,12541,1],[5,11349,12514,12541,2],[5,11355,12514,12541,3],[6,8023,1522,1548,0],[6,8034,1522,1548,1],[6,8042,1522,1548,2],[6,8050,1522,1548,3],[7,6555,1880,1906,0],[7,6562,1880,1906,1],[7,6569,1880,1906,2],[7,6575,1880,1906,3],[8,9470,2639,2645,0],[8,9476,2639,2645,1],[8,9482,2647,2653,2],[8,9488,2647,2653,3],[10,7939,3422,3428,0],[10,7945,3454,3460,1],[10,7951,3430,3436,2],[10,7957,3422,3428,3],[11,9198,3990,4016,0],[11,9204,3990,4016,1],[11,9212,3990,4016,2],[11,9220,3990,4016,3],[12,4877,7685,7716,0],[12,4883,7685,7716,1],[12,4889,7685,7716,2],[12,4895,7685,7716,3],[13,3430,6561,6597,0],[13,3437,6561,6597,1],[13,3444,6561,6597,2],[13,3450,6561,6597,3],[14,6219,6832,6873,0],[14,6225,6832,6873,1],[14,6231,6832,6873,2],[14,6237,6832,6873,3],[15,5842,8918,8954,0],[15,5849,8918,8954,1],[15,5856,8918,8954,2],[15,5862,8918,8954,3],[16,3199,8630,8661,0],[16,3205,8630,8661,1],[16,3213,8630,8661,2],[16,3221,8630,8661,3],[17,10268,6773,6799,0],[17,10274,6773,6799,1],[17,10280,6773,6799,2],[17,10286,6801,6827,3],[18,8569,5804,5829,0],[18,8576,5804,5829,1],[18,8583,5804,5829,2],[18,8589,5804,5829,3],[19,11820,5853,5882,0],[19,11826,5853,5882,1],[19,11832,5853,5882,2],[19,11838,5853,5882,3],[20,11232,8271,8310,0],[20,11239,8271,8310,1],[20,11246,8271,8310,2],[20,11252,8271,8310,3],[21,8715,7884,7926,0],[21,8721,7884,7926,1],[21,8729,7884,7926,2],[21,8737,7884,7926,3],[22,14232,11927,11964,0],[22,14238,11927,11964,1],[22,14244,11927,11964,2],[22,14250,11927,11964,3],[23,12931,11052,11084,0],[23,12938,11052,11084,1],[23,12945,11052,11084,2],[23,12951,11052,11084,3],[24,15637,10932,10958,0],[24,15643,10932,10958,1],[24,15649,10932,10958,2],[24,15655,10932,10958,3],[26,13246,13435,13439,0],[26,13252,13435,13439,1],[26,13258,13441,13445,2],[26,13264,13435,13439,3],[27,17273,17007,17044,0],[27,17279,17007,17044,1],[27,17285,17007,17044,2],[27,17291,17007,17044,3],[28,16204,15518,15561,0],[28,16211,15518,15561,1],[28,16218,15518,15561,2],[28,16224,15518,15561,3],[29,18553,15279,15317,0],[29,18559,15279,15317,1],[29,18565,15279,15317,2],[29,18571,15279,15317,3],[30,19308,16851,16878,0],[30,19315,16851,16878,1],[30,19322,16851,16878,2],[30,19328,16851,16878,3],[32,15847,18573,18598,0],[32,15853,18573,18598,1],[32,15859,18573,18598,2],[32,15865,18573,18598,3],[33,16749,7466,7496,0],[33,16756,7466,7496,1],[33,16763,7466,7496,2],[33,16769,7466,7496,3],[34,15008,6782,6817,0],[34,15014,6782,6817,1],[34,15020,6782,6817,2],[34,15026,6782,6817,3],[35,18322,6294,6338,0],[35,18329,6294,6338,1],[35,18336,6294,6338,2],[35,18342,6294,6338,3],[36,17525,9113,9146,0],[36,17531,9113,9146,1],[36,17539,9113,9146,2],[36,17547,9113,9146,3],[37,4332,12569,12597,0],[37,4338,12569,12597,1],[37,4344,12569,12597,2],[37,4350,12569,12597,3],[38,3010,11348,11374,0],[38,3017,11348,11374,1],[38,3024,11348,11374,2],[38,3030,11348,11374,3],[39,5926,11618,11623,0],[39,5932,11618,11623,1],[39,5938,11618,11623,2],[39,5944,11618,11623,3],[40,5380,14020,14053,0],[40,5387,14020,14053,1],[40,5394,14020,14053,2],[40,5400,14020,14053,3],[41,3325,13752,13790,0],[41,3331,13752,13790,1],[41,3339,13752,13790,2],[41,3347,13752,13790,3],[42,12050,17768,17807,0],[42,12056,17768,17807,1],[42,12062,17768,17807,2],[42,12068,17768,17807,3],[43,10939,15988,16022,0],[43,10946,15988,16022,1],[43,10953,15988,16022,2],[43,10959,15988,16022,3],[44,13225,16120,16124,0],[44,13231,16120,16124,1],[44,13237,16120,16124,2],[44,13243,16126,16130,3],[45,13666,19128,19154,0],[45,13673,19128,19154,1],[45,13680,19128,19154,2],[45,13686,19128,19154,3],[46,10310,18352,18378,0],[46,10316,18352,18378,1],[46,10324,18352,18378,2],[46,10332,18352,18378,3],[47,2444,4312,4319,0],[47,2450,4312,4319,1],[47,2456,4312,4319,2],[47,2462,4312,4319,3],[48,3954,3699,3735,0],[48,3961,3699,3735,1],[48,3968,3699,3735,2],[48,3974,3699,3735,3],[50,1185,4254,4258,0],[50,1191,4260,4264,1],[50,1197,4254,4258,2],[50,1203,4272,4276,3],[51,4164,2538,2568,0],[51,4170,2538,2568,1],[51,4178,2538,2568,2],[51,4186,2538,2568,3],[52,14295,3129,3135,0],[52,14301,3129,3135,1],[52,14307,3129,3135,2],[52,14313,3129,3135,3],[53,12722,2868,2893,0],[53,12729,2868,2893,1],[53,12736,2868,2893,2],[53,12742,2868,2893,3],[55,17336,3304,3343,0],[55,17343,3304,3343,1],[55,17350,3304,3343,2],[55,17356,3304,3343,3],[56,15281,4606,4647,0],[56,15287,4606,4647,1],[56,15295,4606,4647,2],[56,15303,4606,4647,3],[57,12889,4548,4553,0],[57,12895,4548,4553,1],[57,12901,4548,4553,2],[57,12907,4548,4553,3],[58,7121,16019,16050,0],[58,7128,16019,16050,1],[58,7135,16019,16050,2],[58,7141,16019,16050,3],[59,5737,15605,15631,0],[59,5743,15605,15631,1],[59,5749,15605,15631,2],[59,5755,15633,15659,3],[60,8086,14779,14806,0],[60,8093,14779,14806,1],[60,8100,14779,14806,2],[60,8106,14779,14806,3],[61,8715,17226,17258,0],[61,8721,17226,17258,1],[61,8729,17226,17258,2],[61,8737,17226,17258,3],[62,6702,16762,16799,0],[62,6708,16762,16799,1],[62,6714,16762,16799,2],[62,6720,16762,16799,3]]){
 const spans=collectorIndex.get(i)??[];
 spans.push({city,i,top,end,kind,number:1000+4*city+kind,name:['城区干道','城区干道','公交走廊','骑行走廊'][kind]});
 collectorIndex.set(i,spans)
}
function districtCollector(i,j,place,avenue){
 if(avenue||!place?.area||place.area.village||place.canal||place.promenade)return;
 const spine=collectorIndex.get(i)?.find(s=>s.city===place.area.city&&j>=s.top&&j<=s.end);
 if(!spine)return;
 place.bend=0;
 return {spine,edge:j===spine.top?-1:j===spine.end?1:0,tunnel:false}
}
export function planRoads(i,j,place,avenue){
 const extra=national&&districtCollector(i,j,place,avenue);
 if(extra)return extra;
 const spine=byColumn.get(i)?.find(s=>j>=s.top&&j<s.top+60);
 if(spine&&j>=spine.top&&j<spine.top+60){
  if(place){place.promenade=false;place.bend=0}
  return {spine,edge:j===spine.top?-1:j===spine.top+59?1:0,tunnel:!!avenue&&!avenue.tram}
 }
 if(!place?.area||place.area.village||place.promenade||avenue)return;
 // Matched pairs of T junctions enclose a play street without marooning
 // cars at an unmarked dead end. Never cut through a canal or arterial.
 const {city}=place.area;
 const q=expansion[city-3];
 if(q){
  // Pedestrian blocks always start and end as a pair, with parallel
  // roads available on either side. Waterfront paths keep their bridges.
  const x=i-q.left,y=j-q.top;
  if(x<2||x>69||x%q.alley!==1)return;
  const step=(y+Math.floor(x/q.alley)*3)%q.period;
  if(step>1)return;
  const first=y-step;
  if(first<2||first>56||[q.tram,q.bypassRow,28].some(v=>v===first||v===first+1))return;
  if(q.style===1&&[first,first+1].some(v=>v%q.water===0))return;
  place.bend=0;
  return {closed:step===0?1:-1}
 }
 const top=spines[city*3].top;
 const dy=j-top;
 const k=(dy+i*3)%7;
 if(i%5===2&&(k===1||k===2)){
  const start=j-(k-1);
  if(start>top&&start+1<top+59&&city!==1&&city<3&&
     ![3,-10,78,94,0].some(y=>y===start||y===start+1)){
   place.bend=0;
   return {closed:k===1?1:-1}
  }
 }
}
export const arterialHalf=2*localLane,outerLane=localLane*1.5;
export function spineHalf(tile,v){
 const {edge}=tile.network;
 const f=edge?Math.min(1,Math.max(0,(edge<0?v:560+tile.dy-v)/180)):1;
 return localLane*(1+f*f*(3-2*f))
}
export function prepareRoad(tile,net){
 if(!net)return;
 tile.network=net;
 if(!net.spine)return;
 tile.area=net.spine.name+(tile.avenue?' × '+tile.avenue.road:'');
 // Do not keep collisions for trees removed from a widened median.
 tile.trees=tile.trees.filter(([u])=>Math.abs(u-420)>arterialHalf+20);
 tile.boxes=tile.boxes.filter(([u,v,w,h])=>!(w===22&&h===16&&Math.abs(u+11-420)<=arterialHalf+20));
 if(tile.place?.canal&&!tile.avenue){
  for(const box of tile.boxes)if(box[1]===0&&box[3]===91){
   if(!box[0])box[2]=259;
   else{box[0]=581;box[2]=259}
  }
 }
}
const stone='#ffedc9',pale='#f5e7c5',road='#6c7874',gold='#f6c663',green='#255b50';
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;
 if(!r){c.fillRect(x,y,w,h);return}
 c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function line(c,x,y,u,v,k,w=1){
 c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function sign(c,x,y,name,number){
 rect(c,x-1,y-40,4,42,'#324f48');
 rect(c,x-54,y-57,108,30,stone,5);rect(c,x-52,y-55,104,26,green,4);
 rect(c,x-49,y-52,25,20,'#477d89',3);
 c.font='bold 12px system-ui';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle=stone;c.fillText(number,x-36,y-41);c.fillText(name,x+10,y-41,58);c.fillText('↑',x+43,y-41)
}
function pocket(c,tile){
 const {closed:d}=tile.network,cy=tile.dy+280,end=d===1?560+tile.dy-cy:cy;
 c.save();c.translate(420,cy);c.scale(1,d);
 rect(c,-98,44,196,end-44,'#a7c66b');
 rect(c,-65,44,130,end-44,'#957653');rect(c,-62,44,124,end-44,'#ead39d');
 for(let y=52;y<end;y+=18)line(c,-61,y,61,y,'#a7835b50');
 for(let x=-54;x<60;x+=18)line(c,x,49,x,end,'#ae8d603d');
 rect(c,-104,43,208,5,stone);
 for(let x=-52;x<61;x+=21){
  rect(c,x-2,53,5,11,'#4b5a4d',2);rect(c,x-2,55,5,3,gold)
 }
 for(const x of [-48,48])for(let y=110;y<end-25;y+=96){
  rect(c,x-11,y-28,23,55,'#855437',3);rect(c,x-10,y-30,21,53,'#ce8a4e',3);
  for(let j=-19;j<=20;j+=8)rect(c,x-9,y+j,18,2,'#9c6943')
 }
 c.restore();
 sign(c,524,cy+d*71,'步行区','行')
}
export function roadDetails(c,tile){
 const net=tile.network;
 if(!net)return;
 if(net.closed){pocket(c,tile);return}
 const {spine,tunnel}=net;
 const end=560+tile.dy,cy=tile.avenue?rail.mid:tile.dy+280,half=tile.avenue?.tram?rail.half:tile.avenue?express.half:72;
 c.save();c.lineCap='butt';
 for(const d of [-1,1]){
  const length=d<0?cy-half:end-cy-half;
  c.save();c.translate(420,cy+d*half);c.scale(1,d);
  for(let v=0;v<length;v+=4){
   const w=spineHalf(tile,cy+d*(v+half));
   const h=Math.min(4,length-v);
   rect(c,-w-23,v,2*w+46,h,'#b29572');
   rect(c,-w-21,v,2*w+42,h,'#e2cda6');
   rect(c,-w-3,v,2*w+6,h,stone);rect(c,-w,v,2*w,h,road);
   for(const s of [-1,1]){
    if(spine.kind>=2&&w>115){
     const band=w-79;
     rect(c,s*(w-7-band/2)-band/2,v,band,h,spine.kind===2?'#995649':'#277c68')
    }
    rect(c,s*(w-4)-1,v,2,h,pale);
    if(v>69&&v%36<17&&w>115)rect(c,s*w*.5-1,v,2,h,'#ecdfbd');
    if(v>56)rect(c,s*2-1,v,2,h,gold)
   }
  }
  if(!tunnel){
   for(let k=-15;k<=15;k++)rect(c,k*9-3,21,6,23,pale);
   rect(c,4*d+(d<0?-136:0),53,136,3,pale);
   for(const lane of [36,outerLane]){
    const x=d*lane;
    line(c,x,104,x,79,pale,3);
    line(c,x,79,x-6,86,pale,3);line(c,x,79,x+6,86,pale,3)
   }
   if(spine.kind>=2&&length>=188){
    for(const s of [-1,1]){
     c.save();c.translate(s*outerLane,155);c.scale(1,d);c.rotate(s*d*Math.PI/2);
     c.fillStyle=stone;c.textAlign='center';c.font='bold 15px system-ui';
     c.fillText(spine.kind===2?'公交专用':'自行车道',0,5);c.restore()
    }
   }
   if(length>230){
    rect(c,-6,114,12,length-135,stone,6);rect(c,-4,117,8,length-141,'#65914f',5);
    for(let v=124;v<length-30;v+=24)rect(c,-4,v,8,12,'#93ab55',4)
   }
  }else{
   for(const x of [-150,144]){
    rect(c,x,0,6,118,'#655841');
    for(let n=0;n<13;n+=2)rect(c,x,n*9,6,10,gold)
   }
   for(let y=0;y<96;y+=4)rect(c,-144,y,288,4,'rgba(37,46,53,'+(.64*(1-y/96))+')');
   rect(c,-155,0,310,13,'#615945');rect(c,-155,0,310,5,stone);
   for(const x of [-108,-36,36,108])rect(c,x-8,9,16,4,'#ffda79',2)
  }
  c.restore()
 }
 if(!tile.avenue){
  rect(c,276,cy-half,288,2*half,road);
  for(const s of [-1,1]){
   const x=420+s*168;
   for(let k=0;k<14;k++)rect(c,x-10,cy-68+k*10,20,6,stone);
   rect(c,x+s*19,cy+(s>0?-68:3),3,65,stone)
  }
 }else if(tunnel){
  // The express road spans the sunken north–south carriageway.
  rect(c,250,rail.mid-half,340,half*2,road);
  for(const s of [-1,1]){
   for(const y of [80,152])for(let x=252;x<583;x+=30)rect(c,x,rail.mid+y*s,16,2,stone);
   rect(c,250,rail.mid+s*(half-3),340,3,stone);
   for(let x=252;x<583;x+=12)rect(c,x,rail.mid+s*(half-3),3,4,'#7e755f')
  }
  connectors(c,net);
  rect(c,250,rail.mid-8,340,16,'#e6d5a6');rect(c,250,rail.mid-5,340,10,'#769856')
 }
 if(tile.place?.canal&&!tile.avenue){
  for(const x of [257,574])for(let y=0;y<98;y+=16){
   rect(c,x,y,9,15,'#774d36');rect(c,x,y,9,5,'#f3cf79')
  }
 }
 sign(c,tunnel?700:574,cy+half+(tunnel?21:66),tunnel?'直行下穿 ↗':spine.name,'S'+(spine.number));
 c.restore()
}

// Keep pedestrians and the original lake scenery on the surface. Road
// approaches descend at the boundary and cross at separate levels.
export function parkEntrances(c){
 for(const [x,y,angle] of [[0,440,0],[840,440,Math.PI],[420,0,Math.PI/2],[420,720,-Math.PI/2]]){
  c.save();c.translate(x,y);c.rotate(angle);
  rect(c,0,-60,81,120,'#988761');rect(c,0,-56,78,112,stone);
  rect(c,0,-46,76,92,road);
  for(let u=0;u<76;u+=4)rect(c,u,-46,4,92,'rgba(20,32,34,'+u/94+')');
  for(let u=4;u<70;u+=28)rect(c,u,-2,15,4,gold);
  for(const d of [-1,1]){
   for(let i=0;i<5;i++)rect(c,4+i*15,d*49-2,9,4,'#e3a43d');
   rect(c,66,d*25-8,4,16,'#ffdb85')
  }
  rect(c,75,-61,9,122,'#365145',3);rect(c,77,-58,4,116,'#d7bc89',2);
  c.restore()
 }
 sign(c,114,398,'湖底隧道','隧');sign(c,696,398,'湖底隧道','隧')
}

// A temporary section through the landscape shows just the occupied tunnel.
// The deck, lake and normal pedestrian routes remain visible from the surface.
export function tunnelView(c,tile,heading){
 const lake=tile.lake,vertical=!lake||Math.abs(Math.sin(heading))>.7;
 const length=lake?(vertical?584:704):2*express.half,half=lake?localLane:arterialHalf;
 c.save();
 c.translate(tile.x+420,tile.y+(lake?(vertical?360:440):rail.mid));
 if(vertical)c.rotate(Math.PI/2);
 c.translate(-length/2,0);
 const shade=c.createLinearGradient(0,-half-14,0,half+14);
 for(const [v,k] of [[0,'#302a2370'],[.04,'#27393c'],[.12,'#2c393a'],[.45,'#535f5e'],[.87,'#344342'],[.96,'#253236'],[1,'#352a2177']])shade.addColorStop(v,k);
 rect(c,0,-half-14,length,2*half+28,shade,5);
 for(const s of [-1,1]){
  rect(c,0,s*half-2,length,4,'#cac5a1');
  rect(c,0,s*half-1,length,2,'#e8d7a4');
  for(let u=0;u<length-14;u+=18)rect(c,u,s*(half+7)-3,9,6,'#9b7a4a');
  for(let u=17;u<length-12;u+=65){
   const glow=c.createRadialGradient(u,s*half,0,u,s*half,48);
   glow.addColorStop(0,'#ffc86984');glow.addColorStop(1,'#f3d39100');
   rect(c,u-48,s*half-48,96,96,glow);
   rect(c,u-8,s*(half+4)-3,16,6,'#ffe39f',2);
   rect(c,u-6,s*(half+4)-2,12,4,'#fffbee',2)
  }
  if(!lake)for(let x=5;x<length-15;x+=33)rect(c,x,s*localLane-1,16,2,'#fff5cf');
  for(let x=38;x<length-20;x+=120){
   const y=s*localLane/2;
   line(c,x-8*s,y,x+9*s,y,pale,2);
   for(const d of [-1,1])line(c,x+9*s,y,x+4*s,y+4*d,pale,2)
  }
  line(c,0,s*2,length,s*2,gold,2)
 }
 c.restore()
}

// Four outer right-turn connectors at each grade-separated junction.
// Coordinates are relative to the deck centre. The same circular centreline
// drives pavement, vehicle position, wheel lock and collision bounds.
export const rampRadius=net=>126+net.spine.number%4*4;
export function onRamp(tile,u,v){
 if(!tile.network?.tunnel)return false;
 const r=rampRadius(tile.network),x=r+outerLane-Math.abs(u-420),y=r+express.lanes[2]-Math.abs(v-rail.mid);
 return x>=0&&y>=0&&Math.abs(Math.hypot(x,y)-r)<=25
}
export function rampPlan(tile,x,y,a){
 if(!tile?.network?.tunnel)return;
 const u=x-tile.x-420,v=y-tile.y-rail.mid;
 const vertical=Math.abs(Math.sin(a))>.985,horizontal=Math.abs(Math.cos(a))>.985;
 if(!vertical&&!horizontal)return;
 const side=vertical?u:v;
 const d=Math.sign(vertical?Math.sin(a):Math.cos(a));
 const sx=-d,sy=vertical?-d:d;
 if(vertical?Math.abs(side)>arterialHalf:Math.abs(side)>express.half||side*d<8)return;
 const radius=rampRadius(tile.network);
 const lead=-(vertical?v:u)*d-(vertical?express.lanes[2]:outerLane)-radius;
 if(lead<46)return;
 const target=vertical?sx*outerLane:sy*express.lanes[2];
 if(Math.abs(target-side)>lead*.8)return;
 return {vertical,sx,sy,radius,lead,side,target,x:tile.x+420,y:tile.y+rail.mid,
         length:lead+radius*Math.PI/2}
}
export function rampPoint(plan,distance){
 const {vertical,sx,sy,radius:r,lead,side,target,x,y}=plan;
 if(distance<lead){
  const f=distance/lead,offset=side+(target-side)*f*f*(3-2*f);
  return vertical?[x+offset,y+sy*(r+express.lanes[2]+lead-distance)]:[x+sx*(r+outerLane+lead-distance),y+offset]
 }
 const t=vertical?(distance-lead)/r:Math.PI/2-(distance-lead)/r;
 return [x+sx*(outerLane+r-r*Math.cos(t)),y+sy*(express.lanes[2]+r-r*Math.sin(t))]
}
function connectors(c,net){
 const r=rampRadius(net);
 for(const sx of [-1,1])for(const sy of [-1,1]){
  c.save();c.translate(420+sx*(outerLane+r),rail.mid+sy*(express.lanes[2]+r));c.scale(-sx,-sy);
  const arc=(radius,width,color,start=0,end=Math.PI/2)=>{
   c.beginPath();c.arc(0,0,radius,start,end);
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
  };
  c.lineCap='butt';
  arc(r,59,'#4b544c',.25,1.32);
  arc(r,55,'#e6d5b0',.22,1.35);
  arc(r,50,road);
  arc(r-22,2.4,pale,.09,1.48);
  arc(r+22,2.4,gold,.52,1.05);
  c.setLineDash([10,8]);
  arc(r+22,2,pale,0,.52);arc(r+22,2,pale,1.05,Math.PI/2);
  c.setLineDash([]);
  c.rotate(Math.PI/4);c.translate(r,0);c.scale(1,sx===sy?-1:1);
  line(c,0,-12,0,12,pale,3);
  for(const d of [-1,1])line(c,0,12,d*7,3,pale,3);
  c.restore()
 }
}
