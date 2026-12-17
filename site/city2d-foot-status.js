// The walking HUD consumes the current render sample only. It does not
// advance effort, authorize equipment, or simulate missed background frames.
export function bindFootStatus(panel,dataset){
 function publish(name,value){
  if(value===null){
   if(dataset[name]!==undefined)delete dataset[name];
  }else if(dataset[name]!==value)dataset[name]=value;
 }
 const caption=panel?.firstElementChild,meter=panel?.lastElementChild;
 function hide(){
  if(panel&&!panel.hidden)panel.hidden=true;
  if(caption?.textContent)caption.textContent='';
  if(meter?.hasAttribute('value'))meter.removeAttribute('value');
 }
 function clear(){
  publish('stamina',null);publish('pace',null);hide()
 }
 function update(sample,{active=true,pace=0,exerting=false,sprinting=false}={}){
  const ratio=sample?.ratio;
  if(!active||!Number.isFinite(ratio)||ratio<0||ratio>1){clear();return}
  const level=ratio*100,waiting=sample.stopPending===true;
  // A held estimate during a pending stop is not current stamina, even
  // though the panel can explain why its last value has not changed.
  publish('stamina',waiting?null:String(level));
  publish('pace',Number.isFinite(pace)&&pace>=0?String(Math.round(pace)):null);
  if(!waiting&&!exerting&&ratio>.995){hide();return}
  if(panel?.hidden)panel.hidden=false;
  const mode=waiting?'停止同步中 · 上次耐力':sample.winded?'放慢脚步 · 耐力':
   !sample.canRun?'需要休养 · 耐力':sprinting?'跑步 · 耐力':'恢复 · 耐力';
  const text=mode+' '+level.toFixed(1)+'%';
  if(caption&&caption.textContent!==text)caption.textContent=text;
  if(meter&&(meter.value!==level||!meter.hasAttribute('value')))meter.value=level;
 }
 return {update,clear}
}
