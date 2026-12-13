import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {evaluate,validate,seatTable,spread,compare} from './arithmetic.mjs';

const source=readFileSync(new URL('civ38-input.json',import.meta.url));
const input=JSON.parse(source);
const result=JSON.parse(readFileSync(new URL('cases.json',import.meta.url)));
const sum=v=>v.reduce((a,b)=>a+b,0);
const zero=()=>[0,0,0,0];
const agg=matrix=>zero().map((_,i)=>sum(matrix.map(r=>r[i])));
const distance=(v,w)=>sum(v.map((x,i)=>Math.max(0,x-w[i])));

// Independent from arithmetic.mjs: award one seat at a time. BigInt avoids
// rounding at the two equal quotients on the last seat.
function checkSeats(vote,tie){
  const seats=zero();
  if(!sum(vote)) return seats;
  for(let round=0;round<5;round++){
    let v=0;
    for(let j=1;j<4;j++){
      const test=BigInt(vote[j])*BigInt(seats[v]+1)-BigInt(vote[v])*BigInt(seats[j]+1);
      if(test>0n || (test===0n && tie[j]<tie[v]))v=j;
    }
    seats[v]++;
  }
  return seats;
}

test('same source SHA, same results; mismatched district and aggregate receipts fail closed',()=>{
  const {inputSHA256,...saved}=result;
  assert.equal(inputSHA256,createHash('sha256').update(source).digest('hex'));
  const original=structuredClone(input); assert.deepEqual(saved,evaluate(input));
  assert.deepEqual(input,original); assert.equal(result.selectedRule,null);
  for(const fn of [row=>row.report.districts[0].votes[1]++,row=>row.total.cast--,row=>row.audit.verified=false]){
    const copy=structuredClone(input);
    fn(copy.rows[0]);assert.throws(()=>validate(copy));
  }
});

test('seat rule: ties, zero votes, invalid integer inputs and geography',()=>{
  assert.deepEqual(seatTable([1,1,0,0],[8,1,2,3]),[2,3,0,0]);
  assert.deepEqual(seatTable([1,1,0,0],[2,2,9,9]),[3,2,0,0]);
  assert.deepEqual(seatTable(zero(),zero()),zero());
  for(const n of [1.01,-1,Infinity,NaN,null,'1',1e20])assert.throws(()=>spread([n,0,0,0],'spread'));
  assert.throws(()=>spread([1,2,3,4],'d8'));
  assert.throws(()=>spread([1,2,3],'spread'));
});

test('all 1,300 grid points: independent round robin, BigInt seats, integer counts, rates and group isolation',()=>{
  const keys=new Set();
  for(const c of result.cases){
    const {control,where,playerValid,pooled:p,separate:s}=c;
    keys.add([c.size,where,...control].join('/'));
    const r=input.rows.find(x=>x.size===c.size).report, t=r.total;
    assert.equal(playerValid,sum(control)); assert.equal(p.valid,t.valid+playerValid);
    assert.equal(p.playerShare,playerValid/p.valid);
    assert.deepEqual(p.votes,t.votes.map((n,j)=>n+control[j]));
    assert.deepEqual(p.shares,p.votes.map(n=>n/p.valid));
    assert.deepEqual(s.playerShares,control.map(n=>playerValid?n/playerValid:null));
    assert.deepEqual(s.npcSeats,t.seats);
    const a=Array.from({length:8},zero);
    let cursor=0;
    for(let party=0;party<4;party++)for(let i=0;i<control[party];i++)
      a[where==='spread'?cursor++%8:Number(where.slice(1))][party]++;
    assert.deepEqual(agg(a),control);
    const panel=a.map((v,i)=>checkSeats(v,r.districts[i].tieTickets));
    const joint=a.map((v,i)=>checkSeats(v.map((n,j)=>n+r.districts[i].votes[j]),r.districts[i].tieTickets));
    assert.deepEqual(agg(panel),s.playerSeats);assert.deepEqual(agg(joint),p.seats);
    assert.equal(sum(p.seats),40);
    assert.equal(s.vacantPlayerSeats,5*a.filter(x=>sum(x)===0).length);
    assert.equal(sum(s.playerSeats)+s.vacantPlayerSeats,40);
    assert.deepEqual(p.districtChanges,joint.map((v,i)=>distance(v,r.districts[i].seats)));
    assert.equal(p.seatsMoved,sum(p.districtChanges));assert.equal(p.netPartyMoves,distance(p.seats,t.seats));
    assert.ok(p.netPartyMoves<=p.seatsMoved);
    if(!playerValid) assert.equal(p.seatsMoved,0);
    if(playerValid===1) assert.equal(s.vacantPlayerSeats,35);
  }
  assert.equal(keys.size,1300);assert.equal(keys.size,result.cases.length);
});

test('same 100 ballots: denominators, sparse chamber and geographic counterexample',()=>{
  const xs=input.rows.map(({report})=>compare(report,[40,30,20,10],'spread'));
  assert.deepEqual(xs.map(x=>x.pooled.valid),[3176,31062,309453,618215]);
  assert.deepEqual(xs.map(x=>x.pooled.seatsMoved),[1,0,0,0]);
  for(const x of xs)assert.deepEqual(x.separate.playerSeats,[18,14,7,1]);
  const d=input.rows.at(-1).report;
  const equal=compare(d,[0,100,0,0],'spread'), clustered=compare(d,[0,100,0,0],'d3');
  assert.equal(equal.pooled.seatsMoved,0);assert.equal(clustered.pooled.seatsMoved,1);
  assert.deepEqual(equal.pooled.votes,clustered.pooled.votes);
  assert.deepEqual(clustered.pooled.seats,[8,12,12,8]);assert.deepEqual(equal.pooled.seats,[8,11,13,8]);
});
