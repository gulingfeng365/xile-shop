// Actual protocol clients on private loopback. The injected transport
// preserves WebSocket order. Simulated lost segments incur a retransmission
// stall rather than an impossible reordering within one TCP connection.
import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';
import {Channel} from '../../src/channel.mjs';
import {validView,countVisible} from '../../src/interest.mjs';
import {PATH} from '../../src/protocol.mjs';
import {purchases} from './purchases.mjs';
import {code,index,mixes,slots,roleAt,input,mode,phaseList,now,metrics,unit} from './scenarios.mjs';

const WS=createRequire(process.env.MINIFLARE_PACKAGE)('ws');
const {port,scenario,n,token,network,origin,retain}=workerData;
const roster=slots(scenario,n),rand=unit(2139);
const byPhase=Object.fromEntries(phaseList(scenario).map(k=>[k,{
 ...metrics(['walking','driving','turnToPeer','turnToSelf','delivery','farInterval','acrossCity','crossCityTurn','recovery']),
 frames:0,near:0,far:0,inputs:0,turns:0,missed:0,observed:0,unavailable:0,reset:0,cutoff:0,maxPopulation:0}]));
const totals={connections:0,opens:0,full:0,disconnects:{},resets:{},errors:{},up:0,down:0,
 attempts:0,retransmit:0,peakBuffered:0,peakOnline:0,wireFrames:0,late:0};
let start=0,duration=0,online=0,ending=false,ready=false;
const clients=[];
const handshakes=Object.fromEntries(['warmup',...phaseList(scenario),'drain'].map(k=>[k,{
 ...metrics(['opened','tcp','hello','ready','timeout']),began:0,waiting:0,peak:0,timeouts:0,failures:{}}]));
const step=t=>mode(scenario,t-start,duration);
const run=t=>start&&t>=start&&t<start+duration;
function issue(o,k){o[k]=(o[k]||0)+1}
function transit(){
 let arrival=0;
 const waiting=[];
 function release(){
  while(waiting[0]?.ready)waiting.shift().send();
 }
 return (at,send)=>{
  const jitter=network.jitter*(rand()-.5);
  const retry=rand()<network.loss;
  if(retry)totals.retransmit++;
  totals.attempts++;
  const due=arrival=Math.max(at+network.rtt/2+jitter,arrival)+(retry?Math.max(network.rtt,100):0);
  const packet={ready:false,send};
  waiting.push(packet);
  setTimeout(()=>{packet.ready=true;release()},Math.max(0,Math.ceil(due-at)));
 };
}
const business=mixes[scenario]?purchases({scenario,roster,port,token,origin,transit}):null;
function socket(i){
 const begin=now(),band=!start?'warmup':run(begin)?step(begin):'drain',stats=handshakes[band];
 stats.began++;stats.waiting++;stats.peak=Math.max(stats.peak,stats.waiting);
 let settled=false,stage='init',opened;
 function settle(reason){
  if(settled)return;
  settled=true;stats.waiting--;
  if(reason){
   issue(stats.failures,stage+'/'+reason);
   if(reason==='timeout'){stats.timeouts++;stats.timeout.add(now()-begin)}
  }else{
   stats.ready.add(now()-begin);stats.hello.add(now()-opened);
  }
 }
 const upstream=transit(),downstream=transit();
 const raw=new WS('ws://127.0.0.1:'+port+PATH,{origin,headers:{cookie:'fixture='+token[i],'x-fixture-opened':String(begin)},perMessageDeflate:false,
  finishRequest(req){
   req.on('socket',s=>{stage='socket';s.once('connect',()=>{
    stage='tcp';stats.tcp.add(now()-begin);
   })});req.end();
  }});
 totals.connections++;
 const link={settle,
  get bufferedAmount(){return raw.bufferedAmount},
  send(data){
   const bytes=Buffer.byteLength(data);
   upstream(now(),()=>{if(raw.readyState===1){totals.up+=bytes;raw.send(data)}else totals.late++});
  },close(){if(raw.readyState<=1)raw.close()},
  drop(){raw.terminate()}
 };
 raw.on('open',()=>{stage='ws';opened=now();stats.opened.add(opened-begin);totals.opens++;raw.setNoDelay?.(true);link.onopen?.({})});
 raw.on('message',bytes=>{
  const at=now();totals.down+=bytes.length;totals.wireFrames++;
  downstream(at,()=>link.onmessage?.({data:bytes.toString()}));
 });
 raw.on('close',(code,s)=>downstream(now(),()=>link.onclose?.({reason:s.toString(),code})));
 raw.on('error',()=>link.onerror?.({}));
 return link;
}

function client(i){
 const role=roster[i],mate=code(i^1);
 let flight=null;
 let live=false,next=0,lastMode='',sample=null,farAt=0,offline=0,turn=null,oldInput=null,dropped=false;
 function endTurn(reason){
  if(turn&&!turn.remote){
   const stage=byPhase[turn.stage];
   stage[turn.eligible?reason:'unavailable']++;
  }
  turn=null;
 }
 const ch=new Channel({retain,open:()=>flight=socket(i),authorized:()=>!ending,check:validView,now,rand,mode:'display',
  onReset(reason){
   flight?.settle(reason);
   if(live){online--;live=false;if(!ending)offline=now()}
   endTurn('reset');sample=null;oldInput=null;farAt=0;
   if(!ending){
    issue(totals.disconnects,reason);
    issue(totals.resets,[start?step(now()):'warmup',ch.state,reason].join('/'));
   }
  },
  onError:reason=>issue(totals.errors,reason),
  onExtension:(q,t)=>business?.receive(i,q,t)===true,
  onFrame(q,view,at){
   if(q.type==='full'){flight?.settle(null);totals.full++}
   if(!live){
    live=true;online++;totals.peakOnline=Math.max(totals.peakOnline,online);
    if(online===n&&!ready){ready=true;parentPort.postMessage({type:'ready'})}
   }
   if(q.self.alias!==code(i))throw Error('wrong recipient');
   if(!run(at))return;
   const stage=step(at),r=byPhase[stage];
   if(offline){r.recovery.add(at-offline);offline=0}
   r.frames++;r.delivery.add(Math.max(0,at-q.at));
   const state=roleAt(role,i,stage),previous=sample;
   // Pair-specific interactions have priority even when the remainder of
   // the congregation is a density field. Only changed positions qualify.
   const peer=view.get(mate);
   if(peer){
    if(peer.tier!==0)throw Error('interaction downgraded');
    if(!previous||peer.x!==previous.x||peer.y!==previous.y){
     if(previous&&previous.stage===stage&&peer.vehicle===previous.vehicle){
      const metric=peer.vehicle?r.driving:state==='walk'?r.walking:null;
      metric?.add(at-previous.at);
      if(role==='control')r.acrossCity.add(at-previous.at);
     }
     sample={x:peer.x,y:peer.y,at,vehicle:peer.vehicle,stage};
     r.near++;
    }
    const other=clients[i^1]?.turn;
    if(other&&!other.remote&&other.stage===stage&&other.at<=q.at&&peer.vx===other.dx){
     other.remote=true;r.observed++;r.turnToPeer.add(at-other.at);
     if(role==='control')r.crossCityTurn.add(at-other.at);
    }
   }else sample=null;
   if(turn&&!turn.local&&q.ack>=turn.seq&&q.self.vx===turn.dx){
    turn.local=true;r.turnToSelf.add(at-turn.at);
   }
   let changed=false;
   for(const a of q.up)if(a.tier===3)changed=true;
   if(changed){if(farAt)r.farInterval.add(at-farAt);farAt=at;r.far++}
   const population=countVisible(view)+1;
   if(population>n+(stage==='npc'?256:0))throw Error('excess people');
   r.maxPopulation=Math.max(r.maxPopulation,population);
  }
 });
 // Surface validation exceptions to the fixture before Channel closes.
 const receive=ch.receive.bind(ch);
 ch.receive=q=>{
  try{return receive(q)}catch(e){
   console.error('validation',i,e.message,q.type,q.number,ch.number,step(now()));throw e;
  }
 };
 function update(t){
  if(!live||!run(t))return;
  const stage=step(t),phase=byPhase[stage],kind=roleAt(role,i,stage);
  // Packet phases differ across sessions. Keep each pair in sync and
  // leave all drops simultaneous for the reconnect-storm test.
  const cadence=kind==='drive'?80:140;
  if(stage!==lastMode){lastMode=stage;sample=null;farAt=0;oldInput=null;endTurn('cutoff');next=t+(Math.floor(i/2)*37%cadence)}
  if(stage==='reconnect'&&!dropped&&t-start>duration*(4+.15)/6){
   dropped=true;ch.socket.drop();return;
  }
  if(t<next||ch.frozen)return;
  next=t+cadence;
  const action=input(i,t-start,kind);
  if(!action||!ch.self||!!ch.self.vehicle!==(kind==='drive'))return;
  const seq=ch.send(action);
  if(!seq)return;
  phase.inputs++;
  if(action.dx!==undefined&&action.dx!==oldInput){
   endTurn('missed');
   turn={seq,stage,at:now(),dx:action.dx,remote:false,local:false,
    eligible:clients[i^1]?.ch.views.has(code(i))===true};phase.turns++;
   oldInput=action.dx;
  }
  totals.peakBuffered=Math.max(totals.peakBuffered,ch.socket.bufferedAmount);
 }
 return {ch,update,endTurn,get turn(){return turn}};
}

for(let i=0;i<n;i++)clients.push(client(i));
let cursor=0;
const opening=setInterval(()=>{
 const stop=Math.min(n,cursor+50);
 for(;cursor<stop;cursor++)clients[cursor].ch.start(true);
 if(cursor>=n)clearInterval(opening);
},12);
const loop=setInterval(()=>{
 const t=now();
 if(run(t)){
  for(const c of clients)c.update(t);
  business?.update(t,step(t),duration,clients);
 }else if(start&&t>=start+duration)business?.check(t,clients);
},10);
parentPort.on('message',q=>{
 if(q.type==='start'){start=q.at;duration=q.duration}
 if(q.type==='summary'){
  let min=Infinity,max=0,unresolved=0;
  for(const c of clients){
   c.endTurn('cutoff');
   const k=countVisible(c.ch.views)+1;min=Math.min(min,k);max=Math.max(max,k);if(c.ch.pending)unresolved++;
  }
  for(const v of Object.values(byPhase)){
   if(v.turns!==v.observed+v.missed+v.unavailable+v.cutoff+v.reset)throw Error('turn coverage');
  }
  parentPort.postMessage({type:'summary',report:JSON.parse(JSON.stringify({
   ...totals,handshakes,online,unresolved,min,max,byPhase,commerce:business?.summary(),cpuUs:process.threadCpuUsage()
  }))});
 }
 if(q.type==='end'){
  ending=true;clearInterval(loop);clearInterval(opening);
  for(const c of clients)c.ch.stop();
  parentPort.close();
 }
});
