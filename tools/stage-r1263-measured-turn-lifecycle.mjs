// R1263 exact ordinary local ambient measured-turn lifecycle, source-only.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)};
export const originalAmbientPin='dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455';
export const measuredTurnEdits=Object.freeze([
  {
    "old": "function parkApproach(world,car,body,admission=false,getBody){",
    "replacement": "// A completed measured right turn is not a permanent reservation or a\n// reason to stop querying real downstream T junctions. The *accepted* whole\n// vehicle must first clear the original receiving arm, using the same rear\n// clearance as coastTurnReservations. Retain only a local continuation bit;\n// the original analytic route ID and actual pose are never changed.\nfunction releaseCompletedMeasuredTurn(car,body){\n const turn=car?.parkTurn;\n if(!ordinaryStreet(car)||turn?.measured!==true||body?.level!=='surface'||\n    ![turn.x,turn.y,turn.radius,body.x,body.y,body.c,body.s,body.halfLength,body.halfWidth].every(Number.isFinite)||\n    ![0,1].includes(turn.axis)||Math.abs(turn.d)!==1||turn.radius<=0||body.halfLength<=0||body.halfWidth<=0||\n    body.x!==car.x||body.y!==car.y)return car;\n const axis=1-turn.axis,dir=turn.axis?-turn.d:turn.d,u=axis?'y':'x',v=axis?'x':'y',\n  along=axis?body.s:body.c,across=axis?body.c:body.s;\n if(car.axis!==axis||car.d!==dir||along*dir<.98||\n    Math.abs(body[v]-turn[v]-(axis?-dir:dir)*localLane/2)>8)return car;\n const rear=(body[u]-turn[u])*dir-Math.abs(along)*body.halfLength-Math.abs(across)*body.halfWidth;\n if(rear<localLane/2+turn.radius+4)return car;\n const {parkTurn,...rest}=car;\n return {...rest,continuedMeasuredTurn:true};\n}\nfunction parkApproach(world,car,body,admission=false,getBody){"
  },
  {
    "old": "   if((pending.has(key)&&!pending.get(key).unscheduled&&!divert&&!clearClosure)||Math.abs(car.d)!==1||!visible(car,body)||",
    "replacement": "   if((pending.has(key)&&!pending.get(key).unscheduled&&!divert&&car.continuedMeasuredTurn!==true&&!clearClosure)||Math.abs(car.d)!==1||!visible(car,body)||"
  },
  {
    "old": "   const car=held?{...pose,brake:true,spin,stopped,hazard:!!scare,panicCue:scare?.cue}:{...pose,spin,stopped:!!wanted.stopped&&Math.hypot(pose.x-current.x,pose.y-current.y)<1e-4,hazard:!!scare,panicCue:scare?.cue,brake:!!wanted.brake};",
    "replacement": "   const car=releaseCompletedMeasuredTurn(held?{...pose,brake:true,spin,stopped,hazard:!!scare,panicCue:scare?.cue}:{...pose,spin,stopped:!!wanted.stopped&&Math.hypot(pose.x-current.x,pose.y-current.y)<1e-4,hazard:!!scare,panicCue:scare?.cue,brake:!!wanted.brake},body);"
  }
].map(Object.freeze));
export function stageR1263MeasuredTurnLifecycle(s){
 ck(sha(s)===originalAmbientPin,'exact actual R1263 ambient source');const edits=measuredTurnEdits.map(p=>{const at=s.indexOf(p.old);ck(at>=0&&s.lastIndexOf(p.old)===at,'unique original span');return{...p,at,end:at+p.old.length}}).sort((a,b)=>b.at-a.at);
 let out=s;for(const p of edits)out=out.slice(0,p.at)+p.replacement+out.slice(p.end);
 let inv=out;for(const p of edits.slice().reverse()){ck(inv.slice(p.at,p.at+p.replacement.length)===p.replacement,'inverse span');inv=inv.slice(0,p.at)+p.old+inv.slice(p.at+p.replacement.length)}ck(inv===s,'exact original inverse');
 return{source:out,original:sha(s),candidate:sha(out),edits,sourceOnly:true,mayDeploy:false,formalWrites:0};
}
