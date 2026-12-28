// Game-only examination panel for the independently mounted authorized owner.
// No simulated local canvas is accepted as a formal examination.
const endpoint='/api/world/world63/society/driving-exam';
const labels={start:'开始正式游戏驾驶考核',restart:'从原起点重新考核',checkpoint:'确认本次实际检查点',complete:'确认实际停车并完成考核'};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const point=p=>p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
export function mountGameDrivingExam({root,document:doc=globalThis.document,fetcher=globalThis.fetch,current,showWaypoint}={}){
 if(!root?.append||typeof fetcher!=='function'||typeof current!=='function')return null;
 const make=(tag,text='')=>{const e=doc.createElement(tag);e.textContent=text;root.append(e);return e};
 make('h3','正式游戏驾驶考核');
 const status=make('p','请使用真实登记车辆并到达获准考核场地。考试不会自动发放驾照或购车权限。');status.setAttribute('role','status');
 const detail=make('p'),refresh=make('button','核对考核进度'),target=make('button','显示下一考核点'),act=make('button','确认当前考核操作');
 for(const b of [refresh,target,act]){b.type='button';b.style.minHeight='44px'}
 let result=null,busy=false,closed=false;
 const valid=()=>!closed&&root.isConnected!==false&&current()===true;
 function paint(){
  if(!valid())result=null;
  const action=result?.action;
  act.disabled=busy||!valid()||result?.ready!==true||!hex(action?.actionRef)||!labels[action.kind];
  act.textContent=labels[action?.kind]??'当前检查点未准备好';
  const p=result?.progress;detail.textContent=p?.completed?'已完成实际游戏考核，待通过原正式驾照窗口本人申请。':p?'已记录检查点 '+p.checkpoint+' / '+Math.max(0,p.checkpointTotal-1):'尚未开始正式考核';
  target.disabled=busy||!valid()||!point(result?.nextPoint)||typeof showWaypoint!=='function';
  refresh.disabled=busy||!valid();
 }
 async function load(post=false){
  if(!valid()||busy)return;
  const action=result?.action;
  if(post&&act.disabled)return;
  busy=true;paint();
  try{
   const r=await fetcher(endpoint,{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63',...(post?{'Content-Type':'application/json'}:{})},...(post?{method:'POST',body:JSON.stringify({actionRef:action.actionRef})}:{})});
   const q=await r.json();if(!valid())return;
   if(!r.ok){result=null;status.textContent='正式考核暂不可用或当前身份、车辆、地图已经变化；原普通驾驶不受影响。';return}
   if(post){
    if(q.ok!==true){result=null;status.textContent='本次未提交成功。';return}
    status.textContent=q.completed?'实际考核记录已完成，未自动发放驾照。':'实际考核检查点已记录，请继续按地图显示完成下一步。';
    const rr=await fetcher(endpoint,{credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});
    result=rr.ok?await rr.json():null;
   }else{
    result=q;status.textContent=q.progress?.completed?'已保存正式游戏驾驶考核结果（未发驾照）。':q.ready?'当前检查点已通过实际位置核对，可确认。':'请按获准场地的地图点实际驾驶，停稳后核对。';
   }
  }catch{result=null;status.textContent='连接未确认，请重新核对进度；不会自动重复提交。'}finally{busy=false;paint()}
 }
 refresh.onclick=()=>void load();act.onclick=()=>void load(true);
 target.onclick=()=>{if(valid()&&!target.disabled&&point(result?.nextPoint))showWaypoint({...result.nextPoint})};
 paint();return Object.freeze({refresh:()=>load(),close(){closed=true;paint()}});
}
