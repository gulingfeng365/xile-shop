import {groups,styles,defaultLook,validateLook} from './model.mjs';
import {fallback,mount3d} from './render.mjs';
const get=id=>document.getElementById('studio-'+id),form=get('form');
if(form)start();
function start(){
 let look=defaultLook(),snapshot=null,revision=null,busy=false,touched=false,conflict=false,yaw=0,pitch=0,body=false,scheduled=0,capture=null;
 let visual=fallback(get('preview'));visual.render(look);
 const fields=new Map(),colors=new Map(),presets=new Map();
 const status=(t)=>{get('status').textContent=t;};
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
 const same=()=>snapshot&&JSON.stringify(snapshot)===JSON.stringify(look);
 const resetPose=()=>{yaw=0;pitch=0;visual.angle(yaw,pitch);};
 function setDimension(){
   get('dimension').textContent=visual.dimension==='3d'?'3D 角色预览':'2D 兼容预览';
   for(const k of ['front','side','back','body'])get(k).disabled=visual.dimension!=='3d';
   get('dimension').nextElementSibling.hidden=visual.dimension!=='3d';
 }
 function draw(){
  if(scheduled)return;
  scheduled=requestAnimationFrame(()=>{scheduled=0;try{visual.render(look);}catch{visual.dispose();visual=fallback(get('preview'));setDimension();visual.render(look);}});
 }
 function sync(){
   for(const [key,{input,out}] of fields){input.value=look.morph[key];out.value=look.morph[key]>0?'+'+look.morph[key]:String(look.morph[key]);}
   for(const [key,n] of colors)n.value=look.style[key];
   for(const [key,button] of presets)button.setAttribute('aria-pressed',String(look.style.body===key));
   get('save').disabled=busy||conflict||revision===null||same();
   get('reload').hidden=!conflict;get('reload').disabled=busy;
   form.setAttribute('aria-busy',String(busy));
   draw();
 }
 const setStyle=(key,value)=>{
  if(look.style[key]===value)return;
  look={...look,style:{...look.style,[key]:value}};
  change();
 };
 const change=()=>{
  touched=true;
  if(!busy&&!conflict&&revision!==null)status(same()?'当前是已保存的角色外观。':'外观已调整，尚未保存。');
  sync();
 };
 for(const [key,title] of Object.entries(styles.body)){
   const b=el('button',title+'底模');b.type='button';b.title='只替换底模，保留五官、发型和配色';b.addEventListener('click',()=>setStyle('body',key));
   presets.set(key,b);get('presets').append(b);
 }
 const styleNames={body:'角色模型',hair:'发型',hairTint:'发色',iris:'瞳色',tone:'肤色',lipTint:'唇色',cloth:'预览服装配色'};
 for(const [k,v] of Object.entries(styles)){
   const label=el('label'),span=el('span',styleNames[k]),sel=el('select');
   sel.id='studio-style-'+k;label.htmlFor=sel.id;label.append(span,sel);
   for(const [value,label] of Object.entries(v)){const o=el('option',label);o.value=value;sel.append(o);}
   sel.addEventListener('change',()=>setStyle(k,sel.value));colors.set(k,sel);get('styles').append(label);
 }
 for(const [title,labels] of Object.entries(groups)){
   const d=el('details'),sum=el('summary',title+' · '+Object.keys(labels).length+' 项');d.append(sum);
   for(const [key,text] of Object.entries(labels)){
     const line=el('label'),name=el('span',text),input=el('input'),out=el('output');
     input.id='studio-morph-'+key;input.type='range';input.min='-20';input.max='20';input.step='1';
     out.htmlFor=input.id;line.htmlFor=input.id;name.id=input.id+'-label';input.setAttribute('aria-labelledby',name.id);
     line.append(name,input,out);d.append(line);fields.set(key,{input,out});
     input.addEventListener('input',()=>{look.morph[key]=Number(input.value);change();});
   }
   get('morphs').append(d);
 }
 get('front').addEventListener('click',resetPose);
 get('side').addEventListener('click',()=>{yaw=Math.PI/2;pitch=0;visual.angle(yaw,pitch);});
 get('back').addEventListener('click',()=>{yaw=Math.PI;pitch=0;visual.angle(yaw,pitch);});
 get('body').addEventListener('click',()=>{body=!body;visual.frame?.(body?'bust':'portrait');get('body').textContent=body?'看脸部':'看身形';});
 const stage=get('preview');
 stage.addEventListener('pointerdown',e=>{if(visual.dimension!=='3d')return;stage.setPointerCapture(e.pointerId);capture={id:e.pointerId,x:e.clientX,y:e.clientY};});
 stage.addEventListener('pointermove',e=>{if(capture?.id!==e.pointerId)return;yaw+=(e.clientX-capture.x)*.009;pitch+=(e.clientY-capture.y)*.004;pitch=Math.max(-.36,Math.min(.36,pitch));capture={id:e.pointerId,x:e.clientX,y:e.clientY};visual.angle(yaw,pitch);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,()=>{capture=null;});
 async function load(keep=touched){
   if(busy)return;
   busy=true;sync();
   try{
     const r=await fetch('/api/avatar-appearance',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8500)});
     if(r.status===401){revision=null;conflict=false;get('login').hidden=false;status('可以先捏脸预览，登录后能保存到账号。');return;}
     if(!r.ok)throw Error();
     const d=await r.json(),saved=validateLook(d.look);
     if(!saved||!Number.isSafeInteger(d.revision)||d.revision<0)throw Error();
     snapshot=saved;revision=d.revision;conflict=false;get('login').hidden=true;
     if(!keep&&!touched)look=structuredClone(saved);
     status(same()?(d.fromLegacy?'已带入旧版五官设定。保存会创建新版存档。':'已读取角色外观。'):'当前预览和存档不同，尚未覆盖存档。');
   }catch{conflict=true;status('暂时无法读取存档，仍可继续预览。');}
   finally{busy=false;sync();}
 }
 get('reload').addEventListener('click',()=>void load(true));
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(get('save').disabled)return;
   const requestRevision=revision,pending=structuredClone(look);
   busy=true;sync();
   try{
     const r=await fetch('/api/avatar-appearance',{method:'PUT',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8500),headers:{'content-type':'application/json'},body:JSON.stringify({look:pending,revision:requestRevision})});
     if(r.status===409){conflict=true;status('存档状态已变化。重新读取后再保存，当前预览保留。');return;}
     if(r.status===401){revision=null;get('login').hidden=false;status('登录已失效，当前预览保留。');return;}
     if(!r.ok)throw Error();
     const d=await r.json(),saved=validateLook(d.look);
     if(!saved||d.revision!==requestRevision+1)throw Error();
     snapshot=saved;revision=d.revision;touched=!same();
     status(touched?'刚才提交的外观已保存，之后的改动尚未保存。':'角色外观已保存到账号。');
   }catch{conflict=true;status('没有确认保存成功，请重新读取。');}
   finally{busy=false;sync();}
 });
 setDimension();sync();void load();
 void mount3d(stage).then(v=>{visual=v;setDimension();draw();}).catch(()=>{setDimension();draw();});
}
