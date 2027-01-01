// Only mounted by the authenticated, separately admitted synthetic host.
const endpoint='/api/world/world63/pop-community-team';
const labels={
 'guide-start':'导诊员从家出发','guide-step':'导诊员继续步行','guide-wait':'等待导诊员排班','guide-checkin':'导诊员签到',
 'guide-hold':'预留导诊工资','staff-counter':'导诊员接管社区柜台',
 'patient-community-start':'患者从家出发','patient-community-step':'患者步行到社区诊所','community-queue':'登记患者候诊',
 'community-wait':'实际候诊一分钟','community-refer':'确认直接转诊','doctor-start':'医师从家出发',
 'doctor-step':'医师继续步行','doctor-wait':'等候医师排班','doctor-checkin':'医师到岗签到','community-depart':'签发转诊交接',
 'doctor-hold':'预留医师工资','hospital-start':'患者从社区候诊位启程','hospital-step':'患者沿原路到医院',
 'hospital-work':'推进原在岗工时','hospital-care':'完成一次游戏接诊','guide-wage':'结算导诊员班次','doctor-wage':'结算医师班次'
};
export function mountCommunityService(host,{admitted=false,isActive=()=>true}={}){
 if(!admitted||!host||typeof host.append!=='function')return null;
 const el=document.createElement('section');el.className='world63-community-team';el.setAttribute('aria-label','社区导诊与直接转诊独立试点');
 const heading=document.createElement('h3');heading.textContent='社区导诊与直接转诊独立试点';
 const note=document.createElement('p');note.textContent='仅为合成角色、专用独立数据库及离散游戏时钟。不会影响正式玩家、医疗、身份或真实工资。';
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent='读取当前进度…';
 const stats=document.createElement('dl');stats.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.25rem;margin:.6rem 0';
 const next=document.createElement('button');next.type='button';next.textContent='等待读取';next.disabled=true;
 const reload=document.createElement('button');reload.type='button';reload.textContent='刷新试点';
 el.append(heading,note,status,stats,next,reload);host.append(el);
 let current=null,busy=false,revision=0;
 const present=()=>el.isConnected&&isActive();
 const add=(name,value)=>{const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=name;b.textContent=value;b.style.margin='0';stats.append(a,b)};
 function show(p){
  if(!p?.ok||p.formal!==false||p.synthetic!==true){status.textContent='试点暂不可用，请刷新确认。';current=null;next.disabled=true;return}
  current=p;status.textContent=p.message||'服务器已确认；请选择下一项实际操作。';stats.replaceChildren();
  add('导诊步行',p.guideWalk+' 米');add('患者到诊所',p.patientCommunityWalk+' 米');add('医师步行',p.doctorWalk+' 米');
  add('患者直接转诊',p.patientHospitalWalk+' 米');add('已完成交接',p.appointments+' / 3');add('候诊',p.waitingMinutes+' 分钟');
  add('合成患者余额',p.patientBalance+' 联邦币');add('医院现金',p.clinicCash+' 联邦币');add('医院药品',String(p.clinicStock));
  add('导诊已发薪',p.guidePaid+' 联邦币');add('医师已发薪',p.doctorPaid+' 联邦币');
  next.textContent=p.next&&labels[p.next]||'独立班次结束';next.disabled=!p.next||!labels[p.next];
 }
 async function request(action=null){
  if(!present()||busy)return;
  busy=true;next.disabled=true;reload.disabled=true;const version=++revision;
  try{
   const options={method:action?'POST':'GET',credentials:'include',headers:{'X-Xile-Map-Mode':'national-63','Accept':'application/json'}};
   if(action){options.headers['Content-Type']='application/json';options.body=JSON.stringify({action,requestId:crypto.randomUUID().replace(/-/g,'')})}
   const r=await globalThis.fetch(endpoint,options);
   if(!r.ok)throw Error('HTTP '+r.status);
   const body=await r.json();if(present()&&version===revision)show(body.pilot);
  }catch(e){if(present()&&version===revision){status.textContent='请求未确认；请刷新核对后继续。';next.disabled=true}}
  finally{if(present()&&version===revision){busy=false;reload.disabled=false}}
 }
 next.onclick=()=>{if(current?.next&&labels[current.next])void request(current.next)};
 reload.onclick=()=>void request();void request();
 return el;
}
