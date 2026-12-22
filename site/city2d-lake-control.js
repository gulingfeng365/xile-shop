// Private scene only. Render the committed snapshot returned by the lake
// owner. A 202 acknowledges the command, never movement, healing or rescue.
const endpoint='/api/world/world63/lake';
const directions=new Set(['north','east','south','west','hold']);
const valid=n=>Number.isSafeInteger(n)&&n>=0;
function snapshot(data){
 if(data?.ok!==true||![data.sequence,data.x,data.y].every(valid)||
  typeof data.running!=='boolean'||typeof data.assisting!=='boolean'||
  !['dry','shore','deep'].includes(data.zone))return null;
 const {x,y,zone,sequence,running,assisting,condition}=data,hp=condition?.health?.value;
 return Object.freeze({x,y,zone,sequence,running,assisting,
  health:Number.isFinite(hp)&&hp>=1&&hp<=100?hp:null,trained:condition?.swimTrained===true})
}
export function lakeControl({scope,render,request=fetch}){
 const owner=scope();
 let state=null,closing=false,busy=false,controller=null,last=-1;
 const active=()=>!closing&&typeof owner==='string'&&!!owner&&scope()===owner;
 function close(){
  if(closing)return;
  closing=true;controller?.abort();state=null;render(null,'closed')
 }
 async function execute(op,direction){
  if(!active()){close();return false}
  if(busy||op&&(!state||op==='help'&&(state.zone==='dry'||state.assisting&&state.running)||
     op==='steer'&&(state.assisting||!directions.has(direction))))return false;
  busy=true;controller=new AbortController();
  async function send(message){
   const r=await request(endpoint,{credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
    signal:controller.signal,...(message?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(message)}:{method:'GET'})});
   if(!active()||r.status===401||r.status===403){close();throw Error('closed')}
   if(r.status===409&&message){
    const rejection=await r.json();
    return {ok:false,stale:rejection.code==='stale-control'}
   }
   return r.ok?await r.json():null
  }
  try{
   let accepted=true;
   if(op){
    const message={op,sequence:state.sequence};
    if(op==='steer')message.direction=direction;
    let receipt=await send(message);
    // The owner steps every 150 ms. Refresh after a definite sequence
    // rejection; never retry an ambiguous write or a changed session.
    if(receipt?.stale&&active()){
     const observed=snapshot(await send());
     if(!active()){close();return false}
     if(observed&&observed.sequence>last){
      last=observed.sequence;
      if(op==='help'&&observed.zone!=='dry'&&!(observed.assisting&&observed.running)||
         op==='steer'&&!observed.assisting||op==='disconnect'){
       receipt=await send({...message,sequence:last})
      }
     }
    }
    accepted=receipt?.ok===true;
   }
   if(!active()){close();return false}
   const fresh=snapshot(await send());
   if(!active()){close();return false}
   if(!fresh||fresh.sequence<last)throw Error('stale lake position');
   last=fresh.sequence;state=fresh;
   render(fresh,accepted?'ready':'retry');return accepted
  }catch{
   state=null;
   if(active())render(null,'offline');else close();
   return false
  }finally{busy=false;controller=null}
 }
 return {read:()=>execute(),steer:d=>execute('steer',d),help:()=>execute('help'),disconnect:()=>execute('disconnect'),close}
}
export function mountLakeControl(root,{onSnapshot,scope,request,interval=450}){
 const doc=root.ownerDocument,panel=doc.createElement('section'),label=doc.createElement('p');
 label.setAttribute('role','status');panel.setAttribute('aria-label','湖区行动');panel.append(label);
 function button(text,fn){
  const b=doc.createElement('button');b.type='button';b.textContent=text;
  b.onclick=fn;panel.append(b);return b
 }
 const movement=[['北','north'],['西','west'],['停下','hold'],['东','east'],['南','south']].map(([name,d])=>button(name,()=>client.steer(d)));
 const help=button('请求救援',()=>client.help());
 const refresh=button('重新核对位置',()=>client.read());
 root.replaceChildren(panel);
 let poll=null,disposed=false;
 function render(s,phase){
  if(disposed)return;
  clearTimeout(poll);
  if(phase==='closed'){disposed=true;panel.remove();onSnapshot(null);return}
  for(const b of movement)b.disabled=!s||s.assisting;
  help.disabled=!s||s.zone==='dry'||s.assisting&&s.running;
  refresh.hidden=!!s&&phase==='ready';
  if(s){
   const place={dry:'岸上',shore:'浅水区',deep:'深水区'}[s.zone];
   const rescue=s.assisting?(s.running?' · 正在协助回岸':' · 请再次请求救援'):'';
   label.textContent=place+(s.health==null?'':' · 生命 '+s.health)+rescue+
    (phase==='retry'?' · 操作未确认，请重试':'');
   if(s.running)poll=setTimeout(()=>client.read(),Math.max(300,interval))
  }else label.textContent=phase==='offline'?'未取得湖区状态，请重新核对。':'正在核对湖区位置…';
  onSnapshot(s)
 }
 const client=lakeControl({scope,request,render});
 render(null,'initial');
 return {...client,ready:client.read()}
}
