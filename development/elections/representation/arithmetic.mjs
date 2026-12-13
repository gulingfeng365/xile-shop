// Aggregate counterfactuals only. No player IDs, no allocation of voting rights,
// no external writes. A separate group is a report, never an extra numerator.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';

const LENGTH = 4, DISTRICTS = 8, SEATS = 5;
const zero=()=>Array(LENGTH).fill(0);
const total=xs=>xs.reduce((a,b)=>a+b,0);
const add=(v,w)=>v.map((n,i)=>n+w[i]);
const reduce=rows=>rows.reduce(add,zero());
const fraction=v=>v.map(x=>total(v)?x/total(v):null);
const diff=(a,b)=>total(a.map((n,i)=>Math.abs(n-b[i])))/2;
function counts(v){
  assert.ok(Array.isArray(v) && v.length===LENGTH);
  for (const n of v) assert.ok(Number.isSafeInteger(n) && n>=0 && n<=1_000_000_000,'invalid integer count');
}

// Rank every quotient by integer cross-product, including an explicitly frozen
// district-specific tie order. No valid votes means no seats, not a random win.
export function seatTable(v,tickets){
  counts(v); counts(tickets);
  const q=[],result=zero();
  v.forEach((n,k)=>{if(n) for(let divisor=1;divisor<=SEATS;divisor++) q.push({n,k,divisor});});
  q.sort((x,y)=>y.n*x.divisor-x.n*y.divisor || tickets[x.k]-tickets[y.k] || x.k-y.k);
  q.slice(0,SEATS).forEach(x=>result[x.k]++);
  return result;
}

// Verify the entire independently reproduced final report, its underlying
// station totals, and the correspondence with the original scale audit.
export function validate(input){
  assert.deepEqual(input.rows.map(r=>r.size),[10000,100000,1000000,2000000]);
  for(const {size,total:t,audit:a,report:r} of input.rows){
    assert.equal(a.verified,true); assert.equal(a.population,size);assert.equal(a.scope,'npc-only');
    assert.equal(a.reportDigest,createHash('sha256').update(JSON.stringify(r)).digest('hex'));
    assert.equal(a.rollDigest,r.rollDigest);
    assert.equal(a.registered,t.registered);assert.equal(a.ballots,t.cast);
    assert.equal(r.scope,'npc-only');assert.equal(r.populationSize,size);assert.equal(r.kind,'election');
    assert.equal(r.done,true);assert.equal(r.ballotsClosed,true);
    assert.equal(r.districtCount,DISTRICTS);assert.equal(r.seatsPerDistrict,SEATS);
    assert.deepEqual(r.choices,input.rows[0].report.choices);
    assert.deepEqual(r.total,t);
    assert.equal(r.districts.length,DISTRICTS);assert.equal(r.stations.length,16*DISTRICTS);
    for(const row of [t,...r.districts,...r.stations]){
      counts(row.votes); counts(row.seats);
      for(const c of [row.cast,row.valid,row.invalid,row.registered]) assert.ok(Number.isSafeInteger(c) && c>=0);
      assert.equal(total(row.votes),row.valid);assert.equal(row.valid+row.invalid,row.cast);
      assert.ok(row.cast<=row.registered); assert.equal(row.reportedRegistered,row.registered);
      assert.equal(row.turnout,row.registered?row.cast/row.registered:null);assert.deepEqual(row.shares,fraction(row.votes));
    }
    const check=(group,children)=>{
      for(const key of ['registered','cast','valid','invalid'])
        assert.equal(group[key],total(children.map(c=>c[key])));
      assert.deepEqual(group.votes,reduce(children.map(c=>c.votes)));
    };
    r.stations.forEach((s,i)=>{assert.equal(s.station,i);assert.equal(s.district,i>>4);});
    r.districts.forEach((d,i)=>{
      assert.equal(d.district,i);check(d,r.stations.slice(i*16,(i+1)*16));
      assert.deepEqual(d.seats,seatTable(d.votes,d.tieTickets));
    });
    check(t,r.districts);
    assert.deepEqual(t.seats,reduce(r.districts.map(d=>d.seats)));
    assert.equal(total(t.seats),DISTRICTS*SEATS);
  }
  return input;
}

// 'spread' preserves national totals and balances both total and per-choice
// district counts to within one. 'd0'..'d7' put all controls in one district.
export function spread(v,where){
  counts(v);
  const result=Array.from({length:DISTRICTS},zero);
  if(where==='spread'){
    let head=0;
    v.forEach((n,i)=>{
      for(const r of result) r[i]=Math.floor(n/DISTRICTS);
      for(let j=0;j<n%DISTRICTS;j++) result[(head++)%DISTRICTS][i]++;
    });
  } else {
    assert.match(where,/^d[0-7]$/);
    result[Number(where[1])]=v.slice();
  }
  assert.deepEqual(reduce(result),v);
  return result;
}

export function compare(r,control,where){
  const matrix=spread(control,where);
  const panel=r.districts.map((d,i)=>seatTable(matrix[i],d.tieTickets));
  const joint=r.districts.map((d,i)=>seatTable(add(d.votes,matrix[i]),d.tieTickets));
  const pooledSeats=reduce(joint), pooledVotes=add(r.total.votes,control);
  const panelSeats=reduce(panel), n=total(control), valid=total(pooledVotes);
  const districtChanges=joint.map((x,i)=>diff(x,r.districts[i].seats));
  return {size:r.populationSize,playerValid:n,control,where,
    pooled:{valid,playerShare:n/valid,votes:pooledVotes,shares:fraction(pooledVotes),seats:pooledSeats,
      seatsMoved:total(districtChanges),netPartyMoves:diff(pooledSeats,r.total.seats),districtChanges},
    separate:{npcSeats:r.total.seats,playerShares:fraction(control),playerSeats:panelSeats,
      vacantPlayerSeats:DISTRICTS*SEATS-total(panelSeats)},
  };
}

// Symmetric party rotations, fixed magnitude grid and alternate geography.
// Zero/one ballots have no duplicate profiles; grid frequencies are NOT odds.
export function* controls(){
  yield {control:zero(),where:'spread'};
  for(const n of [1,10,100,1000,10000]){
    const profiles=[[n,0,0,0]];
    if(n>=10)profiles.push([4,3,2,1].map(x=>x*(n/10)));
    for(const v of profiles)for(let j=0;j<4;j++){
      const control=[...v.slice(j),...v.slice(0,j)];
      for(const where of ['spread','d0','d1','d2','d3','d4','d5','d6','d7'])yield {control,where};
    }
  }
}

export function evaluate(input){
  validate(input);
  const result={status:'offline-controls-only',selectedRule:null,choices:input.rows[0].report.choices,
    sources:input.rows.map(({size,audit,total})=>({size,reportDigest:audit.reportDigest,
      ballotDigest:audit.ballotDigest,valid:total.valid,votes:total.votes,seats:total.seats})),
    cases:[]};
  for(const {report} of input.rows)for(const {control,where} of controls())
    result.cases.push(compare(report,control,where));
  return result;
}
