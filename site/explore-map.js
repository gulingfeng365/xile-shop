(() => {
 'use strict';
 const by=id=>document.getElementById(id),button=by('exp-open-map'),box=by('exp-map-dialog'),points=by('exp-map-venues'),pin=by('exp-view-pin'),canvas=by('exp-canvas');
 if(!button||!box||!points||!pin||!canvas)return;
 const s='http://www.w3.org/2000/svg';
 const data=[
  ['总店',-7.7,7.2,'/shop#shop'],['银行',7.7,7.4,'/bank'],['档案馆',-7.8,16.7,'/archive#archive'],['市民服务处',7.7,16.9,'/city-hall'],
  ['邮局',-7.7,-1.1,'/mailbox'],['通信营业厅',7.7,-1.1,'/telecom'],['街坊广场',0,26.9,'/neighbors'],['我的家',-26,-2,'/home'],
  ['联邦警务',26.15,-1.75,'/services'],['联邦议会',0,37.1,'/assembly'],['自愿对练',26,35.5,'/duel?venue=street'],['对练区分店',-26.1,25.9,'/shop?zone=arena#shop'],['联邦市场',-26,16.2,'/market'],['阅读室',-12.5,36.2,'/reading#reading'],['值班台',12.6,16.15,'/npc'],['室内靶场',-26,36.35,'/range'],['社区大厅',13.15,36.2,'/account#desk']
 ];
 const x=v=>40+(v+33)*10, y=v=>41+(45-v)*8;
 for(const [name,a,b,path] of data){
  const link=document.createElementNS(s,'a');link.setAttribute('href',path);link.setAttribute('aria-label',name);
  const circle=document.createElementNS(s,'circle');circle.setAttribute('cx',x(a));circle.setAttribute('cy',y(b));circle.setAttribute('r','5');circle.setAttribute('fill',b>=15?'#947223':'#24664e');
  const text=document.createElementNS(s,'text');text.setAttribute('x',x(a));text.setAttribute('y',y(b)+16);text.setAttribute('text-anchor','middle');text.textContent=name;
  link.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||by('exp-direct-route')?.checked)return;
   const route=window.XileWaypoints;
   if(route?.set({name,x:a,z:b,href:path},{x:Number(canvas.dataset.worldX)||0,z:Number(canvas.dataset.worldZ)||0})){event.preventDefault();box.close();}
  });
  link.append(circle,text);points.append(link);
  const touch=by('exp-touch-venues');
  if(touch){
   const target=document.createElement('button');target.type='button';target.textContent=name;
   target.addEventListener('click',()=>{
    if(by('exp-direct-route')?.checked){location.assign(path);return;}
    if(window.XileWaypoints?.set({name,x:a,z:b,href:path},{x:Number(canvas.dataset.worldX)||0,z:Number(canvas.dataset.worldZ)||0}))box.close();
   });
   touch.append(target);
  }
 }
 function locate(){
  const xx=Number(canvas.dataset.worldX)||0,zz=Number(canvas.dataset.worldZ)||1.3;
  pin.setAttribute('transform','translate('+x(xx)+' '+y(zz)+')');
  const car=by('exp-map-car'),cx=Number(canvas.dataset.carX),cz=Number(canvas.dataset.carZ);
  if(car&&Number.isFinite(cx)&&Number.isFinite(cz))car.setAttribute('transform','translate('+x(cx)+' '+y(cz)+')');
  by('exp-map-position').textContent=zz>=15?'你在北侧对练区，已加入对练。':'你在南侧生活区。';
 }
 button.addEventListener('click',()=>{locate();window.XileWaypoints?.refreshLine();box.showModal();});
 by('exp-clear-waypoint')?.addEventListener('click',()=>window.XileWaypoints?.reset());
 window.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()!=='m'||event.metaKey||event.ctrlKey||event.altKey||event.repeat||event.target?.matches?.('input,textarea,select')||document.getElementById('exp-phone-dialog')?.open)return;
  event.preventDefault();if(box.open)box.close();else{locate();window.XileWaypoints?.refreshLine();box.showModal();}
 });
 box.addEventListener('close',()=>button.focus());
})();
