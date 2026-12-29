import assert from 'node:assert/strict';
import test from 'node:test';
import {runwayEnds,airfieldPoint} from '../../../../site/city2d-rebuild-air-airfield.js';
import {jet} from '../../../../site/city2d-rebuild-air-plane.js';
import {simGuide,simFloor,runwayRelative,simPath} from '../../../../site/city2d-rebuild-air-guidance.js';
import {simSeed,simAdvance,simEncode,simDecode,simFinished,simReplay,simKeys as k,simAid,simTickLimit}
  from '../../../../site/city2d-rebuild-air-sim.js';
import {clone} from './fixture.mjs';
import {stick,routes} from './sim-audit.mjs';

const plans=routes().sort((a,b)=>a.lengthM-b.lengthM);
const shortest=plans[0],steep=plans.find(p=>p.to.lengthM===950);
function exercise(p,exercise,choose,at=Infinity){
  let q=simSeed(p,exercise);
  const history=[];
  while(!simFinished(q)&&q.frame<at){
    const f=choose(q)??0;
    history.push(q);q=simAdvance(p,q,f);
  }
  return {q,history};
}
const approach=(choose,at)=>exercise(shortest,'final',choose,at);
const launch=(choose,at)=>exercise(shortest,'departure',q=>!q.frame?k.toga:choose(q),at);

test('control recorder contains only complete deterministic button samples',()=>{
  assert.throws(()=>simSeed(shortest,'flight'));
  for(const bad of [null,{},0,[],undefined,'','0','000','.0','0+','__','éa','00\n','00'.repeat(simTickLimit+1)])
    assert.throws(()=>simDecode(bad));
  for(let n=0;n<4096;n++){
    if([3,12,48].some(bits=>(bits&n)===bits))assert.throws(()=>simEncode(n));
    else assert.deepEqual(simDecode(simEncode(n)),[n]);
  }
  assert.equal(simDecode('00'.repeat(simTickLimit)).length,simTickLimit);
  assert.throws(()=>simAdvance(shortest,simSeed(shortest),4096));
});

test('both runway directions fly on manual inputs alone and restore from any acknowledged checkpoint',()=>{
  for(const p of [shortest,plans.find(q=>q.from.sign!==shortest.from.sign),steep]){
    let s=simSeed(p,'departure'),saved=clone(s),buf='',batches=0,flags=0;
    assert.deepEqual(s.point,airfieldPoint(p.from,runwayEnds(p.from).start,0));
    while(!simFinished(s)){
      const command=stick(p,s);
      flags|=command;
      const prior=clone(s),next=simAdvance(p,s,command);
      assert.deepEqual(s,prior);assert.equal(next.aid,0);
      buf+=simEncode(command);s=next;
      if(buf.length>=2*(17+batches*13%315)||simFinished(s)){
        const projected=simReplay(p,saved,buf);
        assert.deepEqual(projected,s);
        saved=clone(projected);buf='';batches++;
      }
    }
    assert.ok(batches>10);
    assert.equal(s.status,'landed');
    assert.equal(s.manualTicks,s.frame);
    assert.ok(s.touchdown.sinkMps<=2.8&&Math.abs(s.touchdown.rightM)<2);
    assert.equal(s.speedMps,0);assert.equal(s.elevationM,p.to.deckM);
    assert.ok(Math.abs(runwayRelative(p.to,s).along)<p.to.lengthM/2-10);
    for(const n of [k.left,k.right,k.up,k.down,k.more,k.less,k.gear,k.brake,k.toga])assert.ok(flags&n);
    assert.throws(()=>simReplay(p,s,simEncode(k.toga)));
  }
});

test('assistance lets the player take one control, turn and return without snapping',()=>{
  const q=approach(s=>s.frame>=50&&s.frame<=58?k.left:s.frame===63?k.aid:0);
  const turn=q.history[60],follow=q.history[64];
  assert.ok(turn.bank<0);
  assert.equal(turn.aid,simAid.all-simAid.course);
  assert.equal(follow.aid,simAid.all);
  assert.ok(simGuide(shortest,follow).crossM<-.1);
  assert.equal(q.q.status,'landed');
  assert.ok(Math.abs(q.q.touchdown.rightM)<.05);
  assert.ok(q.q.manualTicks>0&&q.q.manualTicks<q.q.frame);
});

test('idle, roll, rejected takeoff, late rotation and low-speed stall have different outcomes',()=>{
  const waiting=exercise(shortest,'departure',()=>0,100);
  assert.equal(waiting.q.status,'ready');
  assert.equal(waiting.q.distanceM,0);assert.equal(waiting.q.speedMps,0);
  const brake=launch(s=>s.frame>=148?k.brake:0);
  assert.equal(brake.q.status,'aborted');assert.equal(brake.q.speedMps,0);
  assert.ok(brake.q.distanceM<shortest.dispatch.usableM);
  const late=launch(s=>s.frame===5?k.aid:0);
  assert.equal(late.q.reason,'runway');assert.deepEqual(late.q.point,late.history.at(-1).point);
  const slow=approach(s=>s.frame>10?k.brake:0);
  assert.equal(slow.q.reason,'stall');assert.equal(slow.q.status,'failed');
  const failed=launch(s=>s.frame>=300?k.left:0);
  assert.ok(['airspace','terrain'].includes(failed.q.reason));
});

test('undercarriage, sink, flare and missed touchdown are verified at the physical threshold',()=>{
  const gear=approach(s=>s.frame===20?k.gear:0);
  assert.equal(gear.q.reason,'gear');
  const steady=s=>s.frame===10?k.up:s.frame===11?k.down:0;
  const sink=approach(steady);
  assert.equal(sink.q.reason,'sink');assert.ok(sink.q.verticalMps< -2.8);
  const smooth=approach(s=>s.frame===410?k.flare:steady(s));
  assert.equal(smooth.q.status,'landed');
  assert.ok(smooth.q.touchdown.sinkMps<=1.5);
  const high=approach(s=>s.frame===270?k.level:0);
  assert.equal(high.q.reason,'missed');
});

test('a steep approach can be flown around the measured circuit before landing',()=>{
  const {q,history}=exercise(steep,'final',s=>s.frame===70?k.toga:0);
  const p=simPath(steep,true);
  assert.equal(q.status,'landed');assert.equal(q.goArounds,1);
  assert.equal(p.parts[0].phase,'missed');
  const phases=[...new Set(history.map(s=>s.phase))];
  for(const phase of ['missed','crosswind','downwind','base'])assert.ok(phases.includes(phase));
  const downwind=history.find(s=>s.phase==='downwind');
  assert.ok(Math.abs(runwayRelative(steep.to,downwind).right)>2*jet.turnM-10);
  for(const s of history.filter((_,i)=>!(i%20))){
    assert.ok(s.elevationM>=simFloor(steep,s.point,s.point));
  }
});
