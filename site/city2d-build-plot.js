import {size,limit,labels,facades,roofs,plotError,plotQuote,plotTemplate,brush} from './city2d-build-plot-model.js';
import {paintPlan,drawPlot} from './city2d-build-plot-art.js';
import {groundPitch} from './city2d-projection.js';
export * from './city2d-build-plot-model.js';
export {drawPlot,floorWalk,floorStops,paintFloor} from './city2d-build-plot-art.js';

const options=items=>Object.entries(items).map(([key,text])=>`<option value="${key}">${text}</option>`).join('');
const tools={paint:'铺地',erase:'擦地',...labels,clear:'拆件'};
const markup=`
<style>
#buildPlot{width:min(850px,97vw);max-width:none;max-height:96dvh;padding:14px;box-sizing:border-box;overflow:auto;font:15px/1.5 system-ui}
#buildPlot section{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:5px 0}
#buildPlot button,#buildPlot select{font:inherit;font-weight:600;background:#e3ecdf;color:#174d42;border:none;width:auto;min-height:40px;margin:0;border-radius:9px;padding:5px 10px}
#buildPlot button[aria-pressed=true],#buildPlot #plotBuild{background:#175346;color:white}
#buildPlot .plotColumns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
#buildPlot canvas{display:block;position:static;width:100%;height:auto;border-radius:10px}
#buildPlot #plotView{background:linear-gradient(#daeae1,#f7e8bd);cursor:default}
#buildPlot strong{font-size:18px;margin-right:auto}
#buildPlot output{color:#9b4024;display:block;min-height:1.5em}
#buildPlot small{display:block;font-size:13px;color:#5d594a}
@media(max-width:650px){
 #buildPlot .plotColumns{display:block}
 #buildPlot #plotGrid{width:min(100%,41dvh);margin:auto}
 #buildPlot #plotView{width:min(70%,235px);margin:auto}
 #buildPlot button,#buildPlot select{padding:4px 8px;min-height:36px}
 #buildPlot footer{position:sticky;bottom:-14px;background:#fffdf6;padding:4px 0}
}
</style>
<section><strong>空地设计室</strong><select aria-label="模板" id="plotTemplate">${options({ell:'转角小楼',court:'三合院',box:'方形店铺',blank:'空白图纸'})}</select>
<button id="plotReset">套用</button><button id="plotClose">关闭</button></section>
<div class="plotColumns"><div>
<section><select aria-label="楼层" id="plotLevel"></select><button id="plotAdd">加一层</button><button id="plotRemove">减顶层</button><button id="plotUndo">撤销</button><button id="plotRedo">重做</button></section>
<canvas width="600" height="600" id="plotGrid" aria-label="逐格绘制楼层"></canvas>
<section id="plotTools">${Object.entries(tools).map(([id,t])=>`<button data-kind="${id}">${t}</button>`).join('')}</section>
<small id="plotHint"></small>
</div><div>
<section>本层外墙<select id="plotFacade" aria-label="本层外墙">${options(facades)}</select>屋顶<select id="plotRoof" aria-label="屋顶">${options(roofs)}</select>
<button id="plotPrev" aria-label="左转">↶</button><span id="plotYaw"></span><button id="plotNext" aria-label="右转">↷</button></section>
<canvas width="660" height="486" id="plotView" aria-label="立体预览"></canvas>
<section><b id="plotStats"></b></section>
<small>候选预算按每平方米 12，加屋顶和构件估算。仅供隔离试建，不扣款。草稿仅存本机。</small>
</div></div>
<footer><output aria-live="polite"></output>
<section><button id="plotSave">保存图纸</button><button id="plotLoad">读取草稿</button><button id="plotBuild">确认试建</button></section></footer>`;

export function openPlot(lot,onBuild){
 const dlg=document.createElement('dialog');
 dlg.id='buildPlot';dlg.innerHTML=markup;
 const find=id=>dlg.querySelector('#plot'+id),notice=dlg.querySelector('output');
 const key='city2d.build.preview.plot.v1.'+lot.id;
 const clone=value=>JSON.parse(JSON.stringify(value));
 let plan=lot.plan&&!plotError(lot.plan)?clone(lot.plan):plotTemplate(),index=0,yaw=2,mode='paint',busy=false;
 const history=[],future=[],grid=find('Grid'),view=find('View'),level=find('Level');
 function snapshot(){
  future.length=0;
  history.push({plan:clone(plan),index});
  if(history.length>60)history.shift()
 }
 function render(message=''){
  const floors=plan.floors;
  level.innerHTML=options(floors.map((_,i)=>(i+1)+' 层'));
  level.value=index;find('Roof').value=plan.roof;
  find('Undo').disabled=!history.length;
  find('Redo').disabled=!future.length;
  find('Facade').value=floors[index].facade||'apricot';
  find('Remove').disabled=floors.length===1;
  find('Add').disabled=floors.length>=limit;
  const ctx=grid.getContext('2d');
  ctx.clearRect(0,0,600,600);
  paintPlan(ctx,floors[index],{x:0,y:0,w:600,h:600},true);
  const c=view.getContext('2d'),angle=yaw*Math.PI/8||Math.PI*2;
  const span=Math.hypot(lot.w,lot.h),height=54*floors.length;
  const scale=Math.min(610/span,440/(height+groundPitch*span));
  c.clearRect(0,0,660,486);c.save();
  c.translate(330,243+height*scale/2);c.scale(scale,scale*groundPitch);c.rotate(angle);
  c.translate(-lot.w/2,-lot.h/2);c.fillStyle='#a5bf83';c.fillRect(0,0,lot.w,lot.h);
  drawPlot(c,{...lot,x:0,y:0},plan,angle);c.restore();
  find('Yaw').textContent=yaw*22.5+'°';
  const {area,footprint,floorAreas,budget}=plotQuote(lot,plan);
  find('Stats').textContent='首层占地 '+footprint.toFixed(2)+' ㎡ · 第 '+(index+1)+' 层 '+floorAreas[index].toFixed(2)+
   ' ㎡ · 共 '+floors.length+' 层，建筑面积 '+area.toFixed(2)+' ㎡ · 候选预算 '+budget;
  for(const button of find('Tools').children)button.setAttribute('aria-pressed',button.dataset.kind===mode);
  find('Hint').textContent=({
   paint:'按住拖动铺地，增加楼层会复制当前平面。',erase:'拖动擦除地板与附属构件。',
   clear:'点格拆除构件。楼梯和电梯会在各层同步拆除。',
   stairs:'点选各层共有的地板，所有层同步移动楼梯。',lift:'点选各层共有的地板，所有层同步移动电梯。'
  })[mode]||'点地板靠外墙的一侧。绿色为入口，橙色为门，蓝色为窗。';
  const error=plotError(plan);
  notice.textContent=message||error;
  find('Build').disabled=!!error||busy
 }
 function load(automatic=false){
  try{
   const draft=JSON.parse(localStorage.getItem(key));
   if(!draft)return render(automatic?'':'还没有草稿');
   if(plotError(draft))return render('草稿不完整，未覆盖当前方案');
   if(!automatic)snapshot();
   index=0;plan=draft;render('已读取本机草稿')
  }catch{render('无法读取本机草稿')}
 }
 find('Load').onclick=()=>load();
 find('Save').onclick=()=>{
  if(plotError(plan))return render();
  try{localStorage.setItem(key,JSON.stringify(plan));render('草稿已保存到本机')}
  catch{render('本机存储不可用，请检查空间和权限')}
 };
 find('Reset').onclick=()=>{
  snapshot();index=0;plan=plotTemplate(find('Template').value);
  if(find('Template').value==='blank')plan.floors[0]={cells:[],fixtures:[]};
  render()
 };
 function travel(from,to){
  if(!from.length)return;
  to.push({plan,index});
  ({plan,index}=from.pop());render()
 }
 find('Undo').onclick=()=>travel(history,future);
 find('Redo').onclick=()=>travel(future,history);
 find('Facade').onchange=e=>{snapshot();plan.floors[index].facade=e.target.value;render()};
 find('Add').onclick=()=>{
  snapshot();const next=clone(plan.floors[index]);
  next.fixtures=next.fixtures.filter(f=>f.kind!=='entry');
  index=plan.floors.push(next)-1;render()
 };
 find('Remove').onclick=()=>{snapshot();plan.floors.pop();index=Math.min(index,plan.floors.length-1);render()};
 level.onchange=()=>{index=+level.value;render()};
 find('Roof').onchange=e=>{snapshot();plan.roof=e.target.value;render()};
 find('Tools').onclick=e=>{if(e.target.dataset.kind){mode=e.target.dataset.kind;render()}};
 find('Next').onclick=()=>{yaw=(yaw+1)%16;render()};
 find('Prev').onclick=()=>{yaw=(yaw+15)%16;render()};
 let last;
 function draw(e){
  const r=grid.getBoundingClientRect(),u=(e.clientX-r.left)*size/r.width,v=(e.clientY-r.top)*size/r.height;
  if(u<0||v<0||u>=size||v>=size)return;
  const x=Math.floor(u),y=Math.floor(v),id=y*size+x;
  if(id===last)return;
  const distances={S:1-v+y,N:v-y,E:1-u+x,W:u-x};
  const order=Object.keys(distances).sort((a,b)=>distances[a]-distances[b]);
  if(last!=null&&(mode==='paint'||mode==='erase')){
   let i=last%size,j=Math.floor(last/size);
   while(i!==x||j!==y){
    if(Math.abs(i-x)>Math.abs(j-y))i+=Math.sign(x-i);else j+=Math.sign(y-j);
    brush(plan,index,j*size+i,mode,order)
   }
  }
  last=id;render(brush(plan,index,id,mode,order))
 }
 grid.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  try{grid.setPointerCapture(e.pointerId)}catch{return render('触控已中断，请重新落笔')}
  snapshot();last=null;draw(e)
 };
 grid.onpointermove=e=>{
  if(grid.hasPointerCapture(e.pointerId)&&(mode==='paint'||mode==='erase'))draw(e)
 };
 find('Close').onclick=()=>dlg.close();
 find('Build').onclick=async()=>{
  if(busy||plotError(plan))return;
  busy=true;dlg.inert=true;
  try{await onBuild(clone(plan));dlg.close()}
  catch(e){busy=false;dlg.inert=false;render(e.message||'试建未完成')}
 };
 dlg.oncancel=e=>{if(busy)e.preventDefault()};
 dlg.onclose=()=>dlg.remove();
 dlg.onkeydown=e=>e.stopPropagation();
 document.body.append(dlg);dlg.showModal();
 if(lot.plan)render();else load(true);
 return dlg
}
