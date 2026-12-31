// Read-only ordinary street visual layer. The host supplies the SAME already
// authenticated map/projection sample as overhead. No actor registration,
// interaction, collision, permissions, source retrieval or world movement.
import {metre} from './city2d-grid.js';
const anonymous=p=>p?.source==='anonymous-sealed-model-visual-only'&&p.positionAuthority==='model-path-projection-only'&&
 p.room==='street'&&p.formalPresence===false&&p.interactable===false&&p.solid===false&&
 /^anon-model-[a-f0-9]{64}$/.test(p.id)&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export const localStreetVisual=p=>p?.activitySource==='rebuild-ambient-model-v1'&&p.modelOnly===true&&p.formalPresence===false&&p.actualDuty===false;
export function preparePerspectiveStreetModels(rows,room,historical=false){
 const seen=new Set(),accepted=[];
 if(room==='street'&&Array.isArray(rows)&&rows.length<=8)for(const p of rows){
  if(!anonymous(p)||seen.has(p.id))continue;
  seen.add(p.id);accepted.push(p);
 }
 return {rows:accepted,historical:historical===true,signature:accepted.length?(historical?'history:':'live:')+accepted.map(p=>p.id).sort().join('|'):''};
}
// Use the perspective camera's horizontal basis, not world x or the
// overhead camera's angle. Only a paint copy has the resolved facing.
export function perspectiveModelStyle(p,heading){
 const v=p.visualTravel;
 if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)||!Number.isFinite(heading))return {dir:p.dir,style:p};
 const n=Math.hypot(...v),side=-Math.sin(heading)*v[0]+Math.cos(heading)*v[1];
 const dir=n>0?(Math.abs(side)<=n*.075?0:Math.sign(side)):p.dir;
 return {dir,style:{...p,visualTravel:undefined}};
}
export function visiblePerspectiveModel(base,scale,w,h){
 return scale>0&&base[0]>=-Math.max(30,24*scale)&&base[0]<=w+Math.max(30,24*scale)&&base[1]>=-10*scale&&base[1]<=h+55*scale+10;
}
// The sealed sampler emits the ordinary 0.76-size standing sprite, without
// avatar equipment or poses. The actual horizontal extrema are its ground
// shadow (right: (1+14)*.76 units) or hair. Include raster/stroke padding and
// the measured fixed-size label, not the broader generic artwork margin.
// A fully clipped model must not count as a painted active street actor.
export function sealedModelIntersectsHorizontal(ctx,p,base,scale,w,historical){
 if(base[0]>=0&&base[0]<=w)return true;
 if(p.avatar||p.child||p.bag||p.gesture||p.heldSide||p.groceries||p.commuting||p.umbrella||p.hat||p.nurse||p.downed||p.flinch||p.seated)return true;
 let labelHalf=0;
 ctx.save();try{
  ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const m=ctx.measureText(historical?'历史快照':'模型投影');
  labelHalf=Math.max(Number(m.width)||0,2*Math.abs(m.actualBoundingBoxLeft||0),2*Math.abs(m.actualBoundingBoxRight||0))*.5+2.5;
 }finally{ctx.restore()}
 const half=Math.max(11.4*scale+1.5,labelHalf);
 return base[0]>=-half&&base[0]<=w+half;
}
export function paintPerspectiveModelLabel(ctx,base,scale,label,historical,opacity=1,marker=false){
 ctx.save();try{
  ctx.globalAlpha*=opacity;ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  ctx.lineWidth=2.5;ctx.strokeStyle='#fff8e5';ctx.fillStyle=historical?'#744804':'#195d52';
  const x=base[0],y=base[1]-(marker?10:45*scale+3);
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);
 }finally{ctx.restore()}
}
export function queuePerspectiveStreetModels(scope,{view,project,canSee,figure,ctx,queue,w,h,lens,rise,heading,people,x,y}){
 let drawn=0;const visible=[];
 for(const p of scope.rows){
  const q=view(p.x,p.y,0);
  if(q[2]<10||q[2]>470)continue;
  const base=project(q),scale=lens/q[2]/rise;
  // Use the real lens, viewport and artwork margin. A fixed ±45° cone
  // clips genuine pedestrians still on screen in wide landscape views.
  if(!visiblePerspectiveModel(base,scale,w,h)||!canSee(p.x,p.y))continue;
  const alpha=Math.min(1,Math.max(0,(q[2]-10)/(1.25*metre)))*(scope.historical ? .78 : .9);
  if(alpha<=0)continue;
  const marker=Math.hypot(p.x-x,p.y-y)<26||[...people,...visible].some(r=>Math.hypot(p.x-r.x,p.y-r.y)<23);
  if(marker&&(base[0]<0||base[0]>w||base[1]<-4))continue;
  if(!marker&&!sealedModelIntersectsHorizontal(ctx,p,base,scale,w,scope.historical))continue;
  // A nearby foot can project below the camera. Mark the screen edge
  // pointing down to that original foot, never draw a false moved body.
  const labelBase=marker&&base[1]>h-4?[base[0],h-4]:base;
  visible.push(p);
  queue.push({depth:q[2]-.1,draw(){
   ctx.save();try{
    ctx.globalAlpha*=alpha;
    if(marker){
     ctx.strokeStyle='#195d52';ctx.lineWidth=1.5;ctx.beginPath();
     if(base[1]>h-4){const u=base[0];ctx.moveTo(u-3,h-8);ctx.lineTo(u,h-2);ctx.lineTo(u+3,h-8);}
     else ctx.ellipse(base[0],base[1],Math.min(6,Math.max(2,5*scale)),2,0,0,Math.PI*2);
     ctx.stroke();
    }
    else{
     const {dir,style}=perspectiveModelStyle(p,heading);ctx.save();ctx.translate(...base);ctx.scale(scale,scale);
     figure(ctx,0,0,p.color||'#4d8079',p.step||0,false,dir,style);ctx.restore();
    }
    paintPerspectiveModelLabel(ctx,labelBase,scale,scope.historical?'历史快照':'模型投影',scope.historical,1,marker);
    drawn++;
   }finally{ctx.restore()}
  }});
 }
 return ()=>drawn;
}
