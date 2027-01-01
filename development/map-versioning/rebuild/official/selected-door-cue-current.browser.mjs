import {streetscape,camera,rotate} from '/city2d-orbit.js';
import {upright as stand} from '/city2d-projection.js';
import {openDistrict} from '/city2d-rebuild-district.js';
import {metre} from '/city2d-grid.js';
function old(ctx,u,v){
 ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
 ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
}
function candidate(ctx,u,v){
 ctx.save();ctx.translate(u,v);stand(ctx);ctx.translate(-u,-v);
 ctx.fillStyle='#ffcf50';ctx.strokeStyle='#815815';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(u-9,v-27);ctx.lineTo(u+9,v-27);ctx.lineTo(u,v-15);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
}
window.run=async()=>{
 const raw=await (await fetch('/district.json')).json(),district=openDistrict(raw),selected=[];
 for(const b of district.blocks()){
  for(const lot of b.lots){const tag=lot.spec.kind==='service'?lot.spec.use:lot.spec.type;
   if(selected.some(x=>x.tag===tag)||!['detached','lowrise','midrise','tower','retail','education','healthcare','office','bank','school'].includes(tag))continue;
   selected.push({b,lot,tag});
  }
  if(selected.length>=7)break;
 }
 let alloc=0;const create=document.createElement.bind(document);document.createElement=(name,...args)=>{if(name==='canvas')alloc++;return create(name,...args)}; const canvas=()=>{const c=document.createElement('canvas');c.width=720;c.height=640;return c};
 const mk=()=>{const c=canvas();c.getContext('2d',{willReadFrequently:true});return c};
 const dummy=document.createElement('canvas');dummy.width=dummy.height=4;
 const draw=streetscape({fade:()=>false,original:dummy,treeStamp:()=>dummy,frontStamp:()=>dummy,trees:[]});
 const pixel=(c)=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 const hit=(a,b,i)=>a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3];
 function render(spec,mode,target=null){
  const c=target||mk(),g=c.getContext('2d'),{lot,b,a}=spec,[u,v]=lot.point;
  const [x,y]=[u+Math.cos(a)*170,v+Math.sin(a)*170],cam=camera(a,x,y,c.width,c.height,1,0,0);
  g.save();g.clearRect(0,0,c.width,c.height);
  if(mode!=='shape'){g.fillStyle='#84998e';g.fillRect(0,0,c.width,c.height)}
  cam.apply(g);
  g.fillStyle='#ffcf50';g.strokeStyle='#815815';g.lineWidth=2;
  if(mode!=='shape'){g.beginPath();g.ellipse(u,v,20,8,0,0,Math.PI*2);g.fill();g.stroke()}
  if(mode==='old')old(g,u,v);
  const tile={key:1,avenue:true,x:b.envelope[0],y:b.envelope[1],dy:0,rebuild:{blocks:[b]},lots:[],stops:{},trees:[]};
  const hits=mode==='shape'?[]:draw(g,[tile],cam,x,y,false,c.width,c.height,[],0);
  if(mode==='new'||mode==='shape')candidate(g,u,v);
  g.restore();
  const [dx,dy]=rotate(u-x,v-y,a),sx=cam.sx+dx*cam.scale,sy=cam.sy+dy*cam.scale*cam.pitch; return {c,hits,rgba:target?null:pixel(c),rect:[Math.max(0,Math.min(c.width-44,Math.floor(sx-22))),Math.max(0,Math.min(c.height-44,Math.floor(sy-40))),44,44]};
 }
 const cases=[];
 for(const f of selected)for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
  const spec={...f,a},base=render(spec,'base'),before=render(spec,'old'),after=render(spec,'new'),shape=render(spec,'shape');
  let count=0,vis0=0,vis1=0,extra=0;
  for(let i=0;i<shape.rgba.length;i+=4){
   if(shape.rgba[i+3]>16){count++;if(hit(base.rgba,before.rgba,i))vis0++;if(hit(base.rgba,after.rgba,i))vis1++;}
   else if(!shape.rgba[i+3]&&hit(base.rgba,after.rgba,i))extra++;
  }
  const sameHits=JSON.stringify(base.hits)===JSON.stringify(before.hits)&&JSON.stringify(base.hits)===JSON.stringify(after.hits);
  if(extra||!sameHits||vis1!==count)throw Error(JSON.stringify({id:f.lot.id,a,count,vis0,vis1,extra,sameHits}));
  if(count)cases.push({spec,result:{id:f.lot.id,tag:f.tag,a,count,vis0,vis1,extra,hits:base.hits.length}});
 }
 const examples=cases.map(x=>x.result),worst=cases.slice().sort((a,b)=>a.result.vis0/a.result.count-b.result.vis0/b.result.count)[0];
 if(!worst||worst.result.vis0===worst.result.count)throw Error('old occlusion not reproduced');
 const targets={old:mk(),new:mk()};for(let i=0;i<8;i++)for(const mode of ['old','new'])render(worst.spec,mode,targets[mode]);
 await new Promise(r=>setTimeout(r,100));const m={old:[],new:[]},calls={old:[],new:[]},beforeAlloc=alloc;
 for(let i=0;i<50;i++)for(const mode of i%2?['new','old']:['old','new']){
  const start=performance.now(),image=render(worst.spec,mode,targets[mode]);calls[mode].push(performance.now()-start);
  image.c.getContext('2d').getImageData(...image.rect);m[mode].push(performance.now()-start);
 }
 const sort=x=>x.slice().sort((a,b)=>a-b),summ=x=>({p50:sort(x)[Math.floor(x.length/2)],p90:sort(x)[Math.floor(x.length*.9)]});
 const additionalCanvases=alloc-beforeAlloc;if(additionalCanvases)throw Error('stable rack allocated new canvases');
 const drawCue={old:[],new:[]};const c=mk(),g=c.getContext('2d'),[u,v]=worst.spec.lot.point;g.translate(320-u,260-v);g.fillStyle='#ffcf50';g.strokeStyle='#815815';g.lineWidth=2;
 for(let n=0;n<24;n++)for(const mode of n%2?['new','old']:['old','new']){const start=performance.now();for(let k=0;k<100;k++)(mode==='old'?old:candidate)(g,u,v);g.getImageData(288,220,64,64);drawCue[mode].push(performance.now()-start);}
 return {cases:examples,additionalCanvases,exactCue100:{old:summ(drawCue.old),new:summ(drawCue.new),raw:drawCue},perf:{old:summ(m.old),new:summ(m.new),drawOld:summ(calls.old),drawNew:summ(calls.new),raw:m},worst:worst.result};
};
