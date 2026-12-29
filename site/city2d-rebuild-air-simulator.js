// Short local prediction for the desk trainer only. Save inputs in order,
// replay from the returned checkpoint and stop at the last confirmed state
// on a connection loss. There is no independent actor or travel clock.
import {airFlight} from './city2d-rebuild-air-jet.js';
import {motionSeconds} from './city2d-rebuild-air-kinematics.js';
import {wrapHeading} from './city2d-rebuild-air-space.js';
import {simGuide} from './city2d-rebuild-air-guidance.js';
import {simKeys as key,simAid,simEncode,simTickMs,simTickLimit,simAdvance,simReplay,
  simFinished,canGoAround} from './city2d-rebuild-air-sim.js';

const held=key.left|key.right|key.up|key.down|key.more|key.less|key.brake;
const saveTicks=225; // 15 seconds of motion at the intercity service rate.
const bindings={
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',
  KeyE:'more',KeyQ:'less',KeyB:'brake',Space:'brake',
  KeyT:'toga',KeyF:'flare',KeyL:'level',KeyG:'gear',
  KeyH:'aid',KeyV:'view',KeyP:'pause'
};
const groups=[
  ['left','左倾','A / ←'],['up','抬头','W / ↑'],['right','右倾','D / →'],
  ['more','加推','E'],['gear','放轮','G'],['toga','全推','T'],['pause','暂停','P'],
  ['level','改平','L'],['down','压低','S / ↓'],['flare','拉平','F'],
  ['less','减推','Q'],['brake','刹车','B / 空格'],['aid','辅助','H'],['view','航图','V']
];
const conflict=n=>{
  for(const both of [key.left|key.right,key.up|key.down,key.more|key.less]){
    if((n&both)===both)n&=~both;
  }
  return n;
};
const help=(q,g)=>{
  if(q.status==='roll')return q.aid&simAid.height?
    '起飞滑跑 · 教练协助抬头，按住方向键可接管。':
    '手飞滑跑 · 空速达到 43 时拉杆，49 米/秒后离地。';
  if(q.status==='landing')return q.aid&simAid.speed?'接地 · 自动减速，保持跑道方向。':'接地 · 按住刹车，减速至停稳。';
  if(q.speedMps<40)return '空速偏低 · 增加推力，适当压低机头。';
  if(q.gear>.1&&q.speedMps>92)return '收起起落架，避免超速。';
  if(g.phase==='approach'){
    if(g.remainingM<1100&&q.gear<1)return '检查放轮 · 不能稳定进近时及早复飞。';
    if(g.remainingM<180)return q.aid&simAid.height?'进入拉平段 · 目标空速 44 米/秒。':'接近跑道 · 点按拉平，准备接地。';
    return '进近 · 对准跑道，参考引导标记。失稳时可及早复飞。';
  }
  if(g.phase==='missed')return '复飞 · 沿跑道延长线爬升，绕场后再次进近。';
  if(q.elevationM<g.targetM-32)return '偏低 · 拉杆爬升，或开启辅助重新截获航路。';
  if(q.elevationM>g.targetM+64)return '偏高 · 压低机头，注意空速。';
  if(Math.abs(g.crossM)>60)return g.crossM<0?'航线在右侧，向右修正。':'航线在左侧，向左修正。';
  if(q.phase==='climb')return q.gear>.1?'爬升 · 注意空速与高度，离地后可收轮。':'爬升 · 注意空速与高度，参考引导标记。';
  if(q.aid===simAid.all)return '教练辅助中 · 按住操纵键可接管相应通道。';
  return '参考仪表调整姿态。点按辅助可重新跟随航路。';
};
const interpolate=(a,b,t)=>{
  if(!a||a===b||t>=1||simFinished(b))return b;
  const q={...b,point:a.point.map((x,i)=>x+(b.point[i]-x)*t)};
  q.heading=wrapHeading(a.heading+wrapHeading(b.heading-a.heading)*t);
  for(const id of ['pitch','bank','verticalMps','speedMps','elevationM','distanceM','gear','thrust']){
    q[id]=a[id]+(b[id]-a[id])*t;
  }
  return q;
};

export function createAirSimulator({context,controls,readout,send,now}){
  const {viewport,canvas}=context,doc=controls.ownerDocument;
  const buttons=new Map(),down=new Map();
  let authority=null,plan=null,state=null,prior=null,camera=0;
  let running=false,last=0,accumulator=0,pulses=0,pending='',sending=null;
  let locked=false,layout='',interrupted=false,message=null;
  const active=()=>!!authority;
  const available=()=>authority&&!interrupted&&!authority.paused&&!authority.blocked&&authority.ok;
  const allowed=id=>authority?.actions.find(a=>a.id===id&&!a.disabled);
  const released=()=>{down.clear();pulses=0};
  function pause(){
    running=false;prior=state;accumulator=0;released();paint();
  }
  function reset(next,note=null){
    pending='';sending=null;state=next;prior=state;running=false;
    accumulator=0;last=now();message=note;layout='';released();
  }
  function bind(reply){
    if(reply===authority)return;
    const {session,service,from,model}=reply.itinerary;
    const old=authority,recovered=interrupted;
    authority=reply;interrupted=false;
    plan=airFlight(service,from);
    if(!old||old.itinerary.session!==session||old.itinerary.from!==from||old.itinerary.service!==service){
      camera=0;reset(model);
    }else if(!available())reset(model,reply.notice);
    else if(sending&&reply.seq===sending.seq+1&&model.frame===sending.frame){
      // Preserve inputs accumulated while a save was in the air. Reapply
      // them to the accepted sample, never to the old prediction twice.
      pending=pending.slice(sending.count);
      sending=null;
      try{state=pending?simReplay(plan,model,pending):model;prior=state}
      catch{reset(model,'操纵进度已重新核对。')}
    }else if(recovered||!old.ok||old.paused||old.blocked||reply.seq!==old.seq){
      reset(model,'已恢复最近一次确认的进度。');
    }
    controls.classList.add('xl-air-controls');
    readout.classList.add('xl-air-readout');
    readout.setAttribute('role','status');
    canvas.dataset.airStage='sim';canvas.dataset.airSite=from;
    paint();
  }
  function start(manual){
    if(!available()||simFinished(state)||locked||sending||pending)return;
    canvas.focus?.({preventScroll:true});
    message=null;last=now();running=true;released();
    if(!state.frame){
      if(manual)pulses|=key.aid;
      if(state.status==='ready')pulses|=key.toga;
    }
    paint();
  }
  function capture(name,source){
    if(!running||!available())return;
    if(name==='pause'){pause();return}
    if(name==='view'){camera=(camera+1)%3;paint();return}
    const value=key[name];
    if(!value)return;
    pulses|=value;
    if(held&value)down.set(source,value);
  }
  function flags(){
    let f=pulses;
    for(const v of down.values())f|=v;
    return conflict(f);
  }
  function keyDown(event){
    if(!authority)return false;
    if(event.metaKey||event.altKey||event.ctrlKey||event.target?.isContentEditable||
      ['SELECT','INPUT','TEXTAREA'].includes(event.target?.tagName))return true;
    const name=bindings[event.code];
    if(!name||event.code==='Space'&&event.target?.tagName==='BUTTON')return true;
    event.preventDefault();event.stopPropagation();
    if(event.repeat)return true;
    if(!running){
      if(name==='pause'&&state.frame&&!simFinished(state))start(false);
      return true;
    }
    capture(name,'k'+event.code);return true;
  }
  const keyUp=event=>{down.delete('k'+event.code)};
  const blur=e=>{if(running&&!viewport.contains?.(e?.relatedTarget))pause()};
  function button(id,label,fn,kind=''){
    const b=doc.createElement('button');
    b.type='button';b.className='xl-air-button '+kind;b.textContent=label;
    b.dataset.mapAction='air-sim-'+id;
    b.onclick=fn;
    controls.append(b);buttons.set(id,b);
    return b;
  }
  function stick(name,label,shortcut){
    const kind=name==='aid'?'xl-air-main':['pause','view'].includes(name)?'xl-air-more':'';
    const b=button(name,label,e=>{
      if(!e?.detail)capture(name,'tap');
      down.delete('tap');
    },kind);
    b.title=label+' · '+shortcut;
    b.onpointerdown=e=>{
      if(e.button>0)return;
      e.stopPropagation();e.preventDefault();
      b.setPointerCapture?.(e.pointerId);
      capture(name,'p'+e.pointerId);
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{down.delete('p'+e.pointerId)};
  }
  function request(id){
    const a=allowed(id);
    if(!a||locked||running||sending||pending)return;
    void send(a);
  }
  function renderButtons(done){
    buttons.clear();controls.replaceChildren();
    if(running){
      controls.dataset.airYoke='1';
      for(const group of groups)stick(...group);
    }else{
      delete controls.dataset.airYoke;
      if(!done&&available()){
        if(state.frame)button('resume','继续驾驶',()=>start(false),'xl-air-main');
        else{
          const phase=state.status==='ready'?'起飞':'进近';
          button('begin','辅助'+phase,()=>start(false),'xl-air-main');
          button('manual','手动'+phase,()=>start(true));
        }
      }
      const external=[...(state.frame?['sim-again']:[]),'sim-open','sim-close'];
      for(const id of external){
        const q=allowed(id);
        if(q)button(id.slice(4),q.label,()=>request(id),'xl-air-more');
      }
    }
    controls.hidden=!buttons.size;
  }
  function updateLabel(id,label){
    const b=buttons.get(id);
    if(b&&b.textContent!==label){
      b.textContent=label;b.title=label+' · '+groups.find(q=>q[0]===id)[2];
    }
  }
  function paint(){
    if(!authority||!state)return;
    const done=simFinished(state),availableNow=available();
    // Keep the exact control nodes while flying. Replacing a pressed
    // button on the first sample or a checkpoint loses pointer capture.
    const next=running?'running':[done,!state.frame,!!availableNow,authority.actions.map(a=>a.id).join('/')].join(':');
    if(next!==layout){layout=next;renderButtons(done)}
    canvas.dataset.airStatus='sim-'+state.status;
    const busy=String(locked||!!sending);
    if(controls.getAttribute('aria-busy')!==busy)controls.setAttribute('aria-busy',busy);
    let note=message;
    if(running){
      updateLabel('gear',state.gearDown?'收轮':'放轮');
      updateLabel('toga',canGoAround(plan,state)?'复飞':'全推');
      updateLabel('aid',state.aid===simAid.all?'手飞':'辅助');
      updateLabel('view',['航图','跟拍','座舱'][camera]);
      const f=flags();
      for(const [id,b] of buttons){
        const pressed=!!(key[id]&f);
        const style=pressed?'1':'0';
        if(b.dataset.airHeld!==style)b.dataset.airHeld=style;
      }
      note=help(state,simGuide(plan,state));
    }else{
      for(const b of buttons.values())b.disabled=!!(locked||sending||pending);
      if(!availableNow)note=message??authority.notice;
      else if(sending||pending)note='正在核对操纵进度…';
      else if(done)note=state.status==='landed'?'已停稳。模拟结束，旅程和资格保持不变。':
        '教练已接管。查看结果后可以重试。';
      else if(!note)note=state.frame?'已暂停，可从保留的位置继续。':'原地模拟 · 教练可辅助操纵，也可全程手飞。';
    }
    readout.hidden=!note;
    if(readout.textContent!==note)readout.textContent=note;
  }
  function interrupt(){
    if(!authority||interrupted)return;
    interrupted=true;
    reset(authority.itinerary.model,'等待同步，保留最后确认的驾驶进度。');paint();
  }
  function checkpoint(){
    const batch={seq:authority.seq,frame:state.frame,count:pending.length};
    sending=batch;
    const action={...allowed('sim-save'),fields:{inputs:pending}};
    void send(action).then(ok=>{
      if(authority&&sending===batch&&!ok)interrupt();
    }).catch(()=>{if(authority&&sending===batch)interrupt()});
  }
  function step(at,online,ready){
    if(!authority)return;
    if(!online){interrupt();return}
    if(!available())return;
    if(running){
      const elapsed=Math.max(0,at-last);last=at;
      if(elapsed>850){message='画面暂停后已保护进度。';pause()}
      else accumulator+=motionSeconds(Math.min(250,elapsed))*1000;
      while(running&&accumulator>=simTickMs){
        if(pending.length>=simTickLimit*2){pause();break}
        const n=flags();
        pulses=0;prior=state;
        state=simAdvance(plan,prior,n);pending+=simEncode(n);
        accumulator-=simTickMs;
        if(simFinished(state))pause();
      }
    }
    if(pending&&(!running||pending.length>=saveTicks*2)&&!sending&&ready&&allowed('sim-save'))checkpoint();
    paint();
  }
  function frame(){
    if(!authority||!state)return null;
    const model=running?interpolate(prior,state,accumulator/simTickMs):state;
    return {model,plan,running,camera,waiting:!!(pending&&!running||sending),guidance:simGuide(plan,model)};
  }
  function clear(){
    if(!authority)return;
    authority=plan=prior=state=sending=null;running=locked=false;pending='';layout='';
    buttons.clear();released();
    delete controls.dataset.airYoke;controls.replaceChildren();
    controls.removeAttribute('aria-busy');
    controls.classList.remove('xl-air-controls');readout.classList.remove('xl-air-readout');
    controls.hidden=readout.hidden=true;readout.textContent='';
    for(const field of ['airStage','airStatus','airSite'])delete canvas.dataset[field];
  }
  viewport.addEventListener('keyup',keyUp,true);
  viewport.addEventListener('blur',blur,true);
  return {active,bind,keyDown,step,frame,clear,interrupt,lock(value){locked=value;paint()},dispose(){
    clear();viewport.removeEventListener('keyup',keyUp,true);viewport.removeEventListener('blur',blur,true);
  }};
}
