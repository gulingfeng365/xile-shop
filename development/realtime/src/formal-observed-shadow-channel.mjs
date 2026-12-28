// Existing #1420 Channel extension. Shadow connection only; movement,
 // collision, interaction and legacy renderer remain owned by the game.
import {Channel} from './channel.mjs';
import {createObservedAreaReceiver} from './formal-observed-area.mjs';
export function createObservedShadowChannel({scope,authorized,onShadow=()=>{},onClear=()=>{},channel={}}={}){
 if(typeof scope!=='function'||typeof authorized!=='function')throw Error('role scope required');
 let activeScope=null,receiver,client,openedAt=null;
 const allowed=()=>typeof activeScope==='string'&&activeScope===scope()&&authorized()===true;
 client=new Channel({...channel,mode:'shadow',authorized:allowed,display:()=>{},onFrame(q,view,now){if(q.type==='full'&&openedAt!==null&&client.round===null){client.round=Math.max(0,now-openedAt);client.sample=client.round;}channel.onFrame?.(q,view,now)},onReset(reason){receiver?.clear(reason);channel.onReset?.(reason)},
  onExtension(q,now){return receiver?.receive(q)===true||channel.onExtension?.(q,now)===true}});
 receiver=createObservedAreaReceiver({allowed,currentGeneration:()=>client.handle,now:client.now,
  transitBudget:q=>Number.isFinite(client.round)&&client.round>=0&&Number.isFinite(client.offset)?Math.max(20,client.round*2,client.now()-(q.sentMonotonic+client.offset)+client.round):Infinity,onShadow,onClear});
 return {start(){if(client.enabled)return false;activeScope=scope();openedAt=client.now();return client.start(allowed())},
  stop(){client.stop();activeScope=null;receiver.clear('stopped')},
  observations(){if(!allowed()){if(client.enabled)client.stop();return null}return receiver.snapshot()},
  scopeChanged(){if(!allowed())this.stop()},get state(){return client.state}}
}
