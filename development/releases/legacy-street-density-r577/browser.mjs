const mode=new URL(location.href).searchParams.get('mode')||'candidate';
const base='./'+mode+'/site/';
const [{region,simulate,width,originY},{expand},{outsideCrowd,rosterPeople},{fillScene},{blocker},{pedestrianRoadPlace},{blockArt,figure},{resident,industries},{sampleNpcStreetMobility}]=await Promise.all(['city2d-region.js','city2d-roam.js','city2d-crowd.js','city2d-routine.js','city2d-geometry.js','city2d-streets.js','city2d-art.js','city2d-jobs.js','city2d-npc-street-mobility.js'].map(x=>import(base+x)));
const map=region(simulate(0));expand(map,0,()=>{},false);const i=9337,j=11591,tile=map.at(i*width+420,originY(j)+220),tiles=[-1,0,1].flatMap(dj=>[-1,0,1].map(di=>map.at((i+di)*width+420,originY(j+dj)+220))).filter(Boolean);
const companies=Array(756);for(let f=0;f<12;f++)companies[f]={city:0,sector:f,name:industries[f].place,open:true,sealed:0,sites:[],crew:Array.from({length:5},(_,slot)=>({...resident(f,slot),index:f*5+slot,activity:['出门通勤','购买晚餐','在岗','在岗','回家探亲'][slot],energy:100}))};
const localDay=1804717896082-((1804717896082+28800000)%86400000),nowAt=h=>localDay+h*3600000;
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');canvas.width=innerWidth;canvas.height=innerHeight;const viewScale=innerWidth<500?1.25:1.1;
const camera={x:tile.x+420,y:tile.y+tile.dy+310},grounds=new Map();
for(const t of tiles)grounds.set(t.key,blockArt(t,false,1));
function draw(hour){
 const now=nowAt(hour),start=performance.now(),people=tiles.flatMap(t=>outsideCrowd(t,now/50,hour,false,true,now/50,1.5/50).filter(p=>!p.id.startsWith('civic-')).concat(rosterPeople(t,null,companies,now/50)));
 const local=fillScene(map,tiles,'street',companies,now,{},people,1.5);
 const legal=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 const mob=sampleNpcStreetMobility({tiles,crowd:local.map(p=>({...p})),ms:now/50,clearFootway:legal,occupied:[]});
 const crowd=local.filter(p=>!mob.hidden.has(p.id)).concat(mob.people);
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#cdd9c6';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.setTransform(viewScale,0,0,viewScale,canvas.width/2-camera.x*viewScale,canvas.height/2-camera.y*viewScale);
 for(const t of tiles)ctx.drawImage(grounds.get(t.key),t.x,t.y,width,560+t.dy);
 let visible=0,model=0,invalid=0;
 for(const p of crowd.sort((a,b)=>a.y-b.y)){
  const x=canvas.width/2+(p.x-camera.x)*viewScale,y=canvas.height/2+(p.y-camera.y)*viewScale;
  if(x< -60||x>canvas.width+60||y< -10||y>canvas.height+60)continue;
  visible++;if(p.activitySource==='legacy-ambient-model-v1'){model++;if(!legal(p.x,p.y)||p.formalPresence!==false||p.actualDuty!==false)invalid++}
  figure(ctx,p.x,p.y,p.color||'#4e7882',p.step||0,p.hat,p.dir,p);
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='rgba(20,30,45,.62)';ctx.fillRect(0,0,canvas.width,38);ctx.fillStyle='white';ctx.font='16px sans-serif';ctx.fillText('银杏路 · '+hour+'时 · '+visible+'人（新增模型 '+model+'）',12,25);
 return {hour,visible,model,invalid,ms:Math.round(performance.now()-start)}
}
const results=[7.5,12,17.5,21,23.5,1.5].map(draw);draw(21);
if(results.some(x=>x.invalid))throw Error('invalid model geometry');document.querySelector('#result').textContent='PASS '+JSON.stringify({mode,width:innerWidth,height:innerHeight,results});
